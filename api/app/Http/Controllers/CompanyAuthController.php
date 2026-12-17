<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Mail\CompanyFirstAccessTokenMail;
use App\Mail\CompanyPasswordResetTokenMail;
use App\Models\CompanyAccount;
use App\Models\CompanyFirstAccessToken;
use App\Models\CompanyPasswordResetToken;
use App\Models\CompanySession;
use App\Services\ContentModerationService;
use App\Services\EmailDeliveryService;
use App\Services\GioAccessService;
use App\Services\GioIntegrationService;
use Closure;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class CompanyAuthController extends Controller
{
    public const TOKEN_PREFIX = 'gioemp_';
    public const ACTIVATION_TICKET_PREFIX = 'gioact_';
    public const RESET_TICKET_PREFIX = 'giorst_';
    public const FIRST_ACCESS_TOKEN_TTL_MINUTES = 15;
    public const FIRST_ACCESS_TICKET_TTL_MINUTES = 15;
    public const FIRST_ACCESS_MAX_ATTEMPTS = 5;
    public const FIRST_ACCESS_RESEND_COOLDOWN_SECONDS = 60;
    public const PASSWORD_RESET_TOKEN_TTL_MINUTES = 15;
    public const PASSWORD_RESET_TICKET_TTL_MINUTES = 15;
    public const PASSWORD_RESET_MAX_ATTEMPTS = 5;
    public const PASSWORD_RESET_RESEND_COOLDOWN_SECONDS = 60;
    public const PASSWORD_POLICY_MESSAGE = 'A senha deve conter ao menos 8 caracteres, 1 letra maiúscula, 1 letra minúscula, 1 número e 1 caractere especial (ex.: @, ., !, *).';

    /** @var list<string> Domínios de e-mail pessoal não permitidos para cadastro corporativo oficial */
    private const PERSONAL_EMAIL_DOMAINS = [
        'gmail.com',
        'googlemail.com',
        'hotmail.com',
        'hotmail.com.br',
        'outlook.com',
        'outlook.com.br',
        'live.com',
        'live.com.br',
        'msn.com',
        'yahoo.com',
        'yahoo.com.br',
        'ymail.com',
        'icloud.com',
        'me.com',
        'mac.com',
        'uol.com.br',
        'bol.com.br',
        'terra.com.br',
        'ig.com.br',
        'globo.com',
        'globomail.com',
        'r7.com',
        'zipmail.com.br',
        'proton.me',
        'protonmail.com',
        'aol.com',
    ];

    public function __construct(
        protected GioIntegrationService $gioService,
        protected GioAccessService $accessService,
        protected ContentModerationService $moderation,
        protected EmailDeliveryService $emailDelivery,
    ) {
    }

    /**
     * Autentica empresa cadastrada por CNPJ ou e-mail corporativo + senha.
     * Emite sessão própria (token `gioemp_...`) sem gravar nada no banco do GIO.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => 'required|string|max:190',
            'password' => 'required|string|max:120',
            'remember' => 'nullable|boolean',
        ], [
            'identifier.required' => 'Informe o CNPJ ou e-mail corporativo.',
            'password.required' => 'Informe sua senha.',
        ]);

        $rawIdentifier = trim((string) $validated['identifier']);
        $password = (string) $validated['password'];
        $remember = (bool) ($validated['remember'] ?? false);

        $emailCandidate = mb_strtolower($rawIdentifier);
        $cnpjDigits = preg_replace('/\D+/', '', $rawIdentifier) ?? '';

        $account = $this->findAccountByIdentifier($rawIdentifier);

        if ($account !== null) {
            if (!$account->is_active) {
                return response()->json([
                    'message' => 'O acesso desta empresa está temporariamente inativo. Contate a SUBFISCO.',
                ], 403);
            }

            if (!Hash::check($password, $account->password)) {
                return response()->json([
                    'message' => 'CNPJ, e-mail ou senha inválidos.',
                ], 401);
            }
        } else {
            // Fallback somente leitura: caso a empresa já possua usuário vinculado em db_sgo_homo (empresa.id_usuario -> users)
            $account = $this->authenticateViaGioLinkedUser($emailCandidate, $cnpjDigits, $password);
            if ($account === null) {
                return response()->json([
                    'message' => 'CNPJ, e-mail ou senha inválidos. Caso seja o primeiro acesso da empresa, utilize "Primeiro acesso".',
                ], 401);
            }
        }

        $session = $this->issueSession($account, $request, $remember);

        return response()->json([
            'token' => $session['plain_token'],
            'expires_at' => $session['expires_at'],
            'empresa' => $this->serializeAccount($account),
        ]);
    }

    /**
     * Etapa 1 do Primeiro Acesso: valida o CNPJ no cadastro oficial de empresas do GIO (somente leitura)
     * e envia um código numérico de 6 dígitos por e-mail a partir de `giosuporte@obras.rj.gov.br`.
     */
    public function requestFirstAccessToken(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'cnpj' => 'required|string|max:30',
            'email' => 'required|email|max:190',
        ], [
            'email.email' => 'Informe um endereço de e-mail corporativo válido.',
        ]);

        $cnpjDigits = preg_replace('/\D+/', '', (string) $validated['cnpj']) ?? '';
        if (strlen($cnpjDigits) !== 14) {
            return response()->json([
                'message' => 'Informe um CNPJ válido com 14 dígitos.',
            ], 422);
        }

        $email = mb_strtolower(trim((string) $validated['email']));

        if (CompanyAccount::where('cnpj_digits', $cnpjDigits)->exists()) {
            return response()->json([
                'message' => 'Esta empresa já possui acesso ativado. Utilize o CNPJ ou e-mail cadastrado para entrar.',
            ], 422);
        }

        if (CompanyAccount::where('email', $email)->exists()) {
            return response()->json([
                'message' => 'Este e-mail corporativo já está vinculado a outra conta de empresa.',
            ], 422);
        }

        $testCompanyMatch = $this->matchConfiguredTestCompany($cnpjDigits, $email);
        if ($testCompanyMatch === 'email_mismatch') {
            return response()->json([
                'message' => 'E-mail não autorizado para o CNPJ de teste configurado neste ambiente.',
            ], 422);
        }

        $gioCompany = null;
        if (is_array($testCompanyMatch)) {
            $gioCompany = $testCompanyMatch;
        } else {
            if ($this->isPersonalEmailDomain($email)) {
                return response()->json([
                    'message' => 'Informe um e-mail corporativo cadastrado no GIO (e-mails pessoais não são aceitos).',
                ], 422);
            }

            $dbStatus = $this->gioService->checkDatabaseStatus();
            if (!$dbStatus['connected']) {
                return response()->json([
                    'message' => 'Base de empresas do GIO temporariamente indisponível para validar o CNPJ. Tente novamente em instantes.',
                ], 503);
            }

            $gioCompany = $this->gioService->findCompanyByCnpj($cnpjDigits);
            if ($gioCompany === null) {
                return response()->json([
                    'message' => 'CNPJ não localizado no cadastro oficial de empresas da SEIOP. Solicite o credenciamento junto à SUBFISCO.',
                ], 422);
            }

            $registeredEmail = mb_strtolower(trim((string) ($gioCompany['registered_email'] ?? '')));
            if ($registeredEmail === '') {
                return response()->json([
                    'message' => 'Esta empresa ainda não possui um e-mail corporativo cadastrado no GIO vinculado a este CNPJ. Solicite a atualização cadastral junto à SUBFISCO.',
                ], 422);
            }

            if ($email !== $registeredEmail) {
                return response()->json([
                    'message' => 'O e-mail corporativo informado não corresponde ao e-mail cadastrado no GIO para este CNPJ.',
                ], 422);
            }
        }

        if (CompanyAccount::where('gio_empresa_id', $gioCompany['id_empresa'])->exists()) {
            return response()->json([
                'message' => 'Esta empresa já possui acesso ativado. Utilize o CNPJ ou e-mail cadastrado para entrar.',
            ], 422);
        }

        // Invalida códigos anteriores ainda não utilizados para o mesmo CNPJ ou e-mail
        CompanyFirstAccessToken::whereNull('used_at')
            ->where(function ($q) use ($cnpjDigits, $email) {
                $q->where('cnpj_digits', $cnpjDigits)->orWhere('email', $email);
            })
            ->update(['used_at' => now()]);

        $plainCode = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $cnpjFormatted = GioIntegrationService::formatCnpj($cnpjDigits);
        $supportEmail = (string) config(
            'mail.gio_support_address',
            CompanyFirstAccessTokenMail::SENDER_EMAIL
        );

        $tokenRecord = CompanyFirstAccessToken::create([
            'gio_empresa_id' => $gioCompany['id_empresa'],
            'cnpj_digits' => $cnpjDigits,
            'company_name' => $gioCompany['nome_empresa'],
            'email' => $email,
            'token_hash' => hash('sha256', $plainCode),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(self::FIRST_ACCESS_TOKEN_TTL_MINUTES),
            'ip_address' => $request->ip(),
        ]);

        $deliveryEmail = $this->resolveTestCompanyDeliveryEmail($cnpjDigits, $email);

        try {
            Mail::to($deliveryEmail)->send(new CompanyFirstAccessTokenMail(
                companyName: $gioCompany['nome_empresa'],
                cnpjFormatted: $cnpjFormatted,
                token: $plainCode,
                expiresInMinutes: self::FIRST_ACCESS_TOKEN_TTL_MINUTES,
            ));
        } catch (Throwable $e) {
            $tokenRecord->delete();
            Log::error('Falha ao enviar código de validação de primeiro acesso via ' . $supportEmail . ': ' . $e->getMessage());

            return response()->json([
                'message' => "Não foi possível enviar o e-mail de validação por {$supportEmail} no momento. Tente novamente em instantes.",
            ], 503);
        }

        $mailer = (string) config('mail.default', 'log');
        $exposeDevToken = !app()->isProduction()
            && (bool) config('app.debug', false)
            && in_array($mailer, ['log', 'array'], true);

        $payload = [
            'sent' => true,
            'sender' => $supportEmail,
            'email' => $email,
            'empresa' => [
                'id_empresa' => (int) $gioCompany['id_empresa'],
                'nome_empresa' => $gioCompany['nome_empresa'],
                'cnpj' => $cnpjFormatted,
            ],
            'expires_in_minutes' => self::FIRST_ACCESS_TOKEN_TTL_MINUTES,
            'resend_cooldown_seconds' => self::FIRST_ACCESS_RESEND_COOLDOWN_SECONDS,
            'mail_driver' => $mailer,
        ];

        if ($deliveryEmail !== $email) {
            $payload['delivered_to'] = $deliveryEmail;
        }

        if ($exposeDevToken) {
            $payload['dev_token'] = $plainCode;
        }

        return response()->json($payload);
    }

    /**
     * Etapa 2 do Primeiro Acesso: valida o código numérico de 6 dígitos enviado por
     * `giosuporte@obras.rj.gov.br` e libera um ticket temporário de uso único para a etapa 3 ("Criar senha").
     */
    public function verifyFirstAccessToken(Request $request): JsonResponse
    {
        $supportEmail = (string) config(
            'mail.gio_support_address',
            CompanyFirstAccessTokenMail::SENDER_EMAIL
        );

        $validated = $request->validate([
            'cnpj' => 'required|string|max:30',
            'email' => 'required|email|max:190',
            'token' => 'required|string|max:16',
        ], [
            'token.required' => "Informe o código de validação enviado por {$supportEmail}.",
            'email.email' => 'Informe um endereço de e-mail corporativo válido.',
        ]);

        $cnpjDigits = preg_replace('/\D+/', '', (string) $validated['cnpj']) ?? '';
        if (strlen($cnpjDigits) !== 14) {
            return response()->json([
                'message' => 'Informe um CNPJ válido com 14 dígitos.',
            ], 422);
        }

        $tokenDigits = preg_replace('/\D+/', '', (string) $validated['token']) ?? '';
        if (strlen($tokenDigits) !== 6) {
            return response()->json([
                'message' => 'O código de validação deve conter exatamente 6 dígitos numéricos.',
            ], 422);
        }

        $email = mb_strtolower(trim((string) $validated['email']));

        $tokenRecord = CompanyFirstAccessToken::where('cnpj_digits', $cnpjDigits)
            ->where('email', $email)
            ->whereNull('used_at')
            ->latest('id')
            ->first();

        if ($tokenRecord === null) {
            return response()->json([
                'message' => "Nenhum código ativo encontrado para este CNPJ e e-mail. Solicite o envio por {$supportEmail}.",
            ], 422);
        }

        if ($tokenRecord->expires_at->isPast()) {
            $tokenRecord->forceFill(['used_at' => now()])->save();

            return response()->json([
                'message' => 'O código de validação expirou (validade de 15 minutos). Solicite um novo código.',
            ], 422);
        }

        if ($tokenRecord->attempts >= self::FIRST_ACCESS_MAX_ATTEMPTS) {
            $tokenRecord->forceFill(['used_at' => now()])->save();

            return response()->json([
                'message' => 'Limite de tentativas excedido para este código. Solicite um novo código de validação.',
            ], 422);
        }

        if (!hash_equals($tokenRecord->token_hash, hash('sha256', $tokenDigits))) {
            $tokenRecord->increment('attempts');
            $remaining = max(0, self::FIRST_ACCESS_MAX_ATTEMPTS - (int) $tokenRecord->fresh()->attempts);

            if ($remaining === 0) {
                $tokenRecord->forceFill(['used_at' => now()])->save();

                return response()->json([
                    'message' => 'Código incorreto e limite de tentativas atingido. Solicite um novo código de validação.',
                ], 422);
            }

            return response()->json([
                'message' => "Código de validação inválido. Confira o e-mail enviado por {$supportEmail} ({$remaining} tentativa(s) restante(s)).",
            ], 422);
        }

        $plainTicket = self::ACTIVATION_TICKET_PREFIX . bin2hex(random_bytes(24));
        $tokenRecord->forceFill([
            'verified_at' => now(),
            'activation_ticket_hash' => hash('sha256', $plainTicket),
            'ticket_expires_at' => now()->addMinutes(self::FIRST_ACCESS_TICKET_TTL_MINUTES),
        ])->save();

        return response()->json([
            'verified' => true,
            'activation_ticket' => $plainTicket,
            'expires_in_minutes' => self::FIRST_ACCESS_TICKET_TTL_MINUTES,
            'email' => $email,
            'empresa' => [
                'id_empresa' => (int) $tokenRecord->gio_empresa_id,
                'nome_empresa' => $tokenRecord->company_name,
                'cnpj' => GioIntegrationService::formatCnpj($cnpjDigits),
            ],
        ]);
    }

    /**
     * Etapa 3 do Primeiro Acesso (e rota `/register`): aceita o `activation_ticket` emitido na Etapa 2
     * (ou o código de 6 dígitos diretamente para compatibilidade), cria a credencial local e autentica a empresa.
     */
    public function register(Request $request): JsonResponse
    {
        $supportEmail = (string) config(
            'mail.gio_support_address',
            CompanyFirstAccessTokenMail::SENDER_EMAIL
        );

        $validated = $request->validate([
            'cnpj' => 'required|string|max:30',
            'email' => 'required|email|max:190',
            'token' => 'nullable|string|max:16',
            'activation_ticket' => 'nullable|string|max:120',
            'contact_name' => 'nullable|string|max:150',
            'password' => $this->strongPasswordRules(),
        ], [
            'password.required' => 'Informe uma senha.',
            'password.min' => self::PASSWORD_POLICY_MESSAGE,
            'password.confirmed' => 'A confirmação de senha não confere.',
            'email.email' => 'Informe um endereço de e-mail corporativo válido.',
        ]);

        $cnpjDigits = preg_replace('/\D+/', '', (string) $validated['cnpj']) ?? '';
        if (strlen($cnpjDigits) !== 14) {
            return response()->json([
                'message' => 'Informe um CNPJ válido com 14 dígitos.',
            ], 422);
        }

        $activationTicket = trim((string) ($validated['activation_ticket'] ?? ''));
        $tokenDigits = preg_replace('/\D+/', '', (string) ($validated['token'] ?? '')) ?? '';

        if ($activationTicket === '' && $tokenDigits === '') {
            return response()->json([
                'message' => "Valide o código enviado por {$supportEmail} antes de criar sua senha.",
            ], 422);
        }

        if ($activationTicket === '' && strlen($tokenDigits) !== 6) {
            return response()->json([
                'message' => 'O código de validação deve conter exatamente 6 dígitos numéricos.',
            ], 422);
        }

        $email = mb_strtolower(trim((string) $validated['email']));
        $contactName = trim((string) ($validated['contact_name'] ?? '')) ?: null;

        if ($this->moderation->hasOffensiveContent($contactName)) {
            return response()->json([
                'message' => ContentModerationService::BLOCKED_MESSAGE,
            ], 422);
        }

        if (CompanyAccount::where('cnpj_digits', $cnpjDigits)->exists()) {
            return response()->json([
                'message' => 'Esta empresa já possui acesso ativado. Utilize o CNPJ ou e-mail cadastrado para entrar.',
            ], 422);
        }

        if (CompanyAccount::where('email', $email)->exists()) {
            return response()->json([
                'message' => 'Este e-mail corporativo já está vinculado a outra conta de empresa.',
            ], 422);
        }

        if ($activationTicket !== '') {
            if (!str_starts_with($activationTicket, self::ACTIVATION_TICKET_PREFIX)) {
                return response()->json([
                    'message' => 'Sessão de validação inválida. Valide o código novamente.',
                ], 422);
            }

            $tokenRecord = CompanyFirstAccessToken::where('cnpj_digits', $cnpjDigits)
                ->where('email', $email)
                ->where('activation_ticket_hash', hash('sha256', $activationTicket))
                ->whereNotNull('verified_at')
                ->whereNull('used_at')
                ->latest('id')
                ->first();

            if ($tokenRecord === null) {
                return response()->json([
                    'message' => 'Sessão de ativação inválida ou já utilizada. Solicite um novo código.',
                ], 422);
            }

            if ($tokenRecord->ticket_expires_at === null || $tokenRecord->ticket_expires_at->isPast()) {
                $tokenRecord->forceFill(['used_at' => now()])->save();

                return response()->json([
                    'message' => 'O tempo para criar a senha expirou. Solicite um novo código de validação.',
                ], 422);
            }
        } else {
            $tokenRecord = CompanyFirstAccessToken::where('cnpj_digits', $cnpjDigits)
                ->where('email', $email)
                ->whereNull('used_at')
                ->latest('id')
                ->first();

            if ($tokenRecord === null) {
                return response()->json([
                    'message' => "Nenhum código ativo encontrado para este CNPJ e e-mail. Solicite o envio por {$supportEmail}.",
                ], 422);
            }

            if ($tokenRecord->expires_at->isPast()) {
                $tokenRecord->forceFill(['used_at' => now()])->save();

                return response()->json([
                    'message' => 'O código de validação expirou (validade de 15 minutos). Solicite um novo código.',
                ], 422);
            }

            if ($tokenRecord->attempts >= self::FIRST_ACCESS_MAX_ATTEMPTS) {
                $tokenRecord->forceFill(['used_at' => now()])->save();

                return response()->json([
                    'message' => 'Limite de tentativas excedido para este código. Solicite um novo código de validação.',
                ], 422);
            }

            if (!hash_equals($tokenRecord->token_hash, hash('sha256', $tokenDigits))) {
                $tokenRecord->increment('attempts');
                $remaining = max(0, self::FIRST_ACCESS_MAX_ATTEMPTS - (int) $tokenRecord->fresh()->attempts);

                if ($remaining === 0) {
                    $tokenRecord->forceFill(['used_at' => now()])->save();

                    return response()->json([
                        'message' => 'Código incorreto e limite de tentativas atingido. Solicite um novo código de validação.',
                    ], 422);
                }

                return response()->json([
                    'message' => "Código de validação inválido. Confira o e-mail enviado por {$supportEmail} ({$remaining} tentativa(s) restante(s)).",
                ], 422);
            }
        }

        if (CompanyAccount::where('gio_empresa_id', $tokenRecord->gio_empresa_id)->exists()) {
            $tokenRecord->forceFill(['used_at' => now()])->save();

            return response()->json([
                'message' => 'Esta empresa já possui acesso ativado. Utilize o CNPJ ou e-mail cadastrado para entrar.',
            ], 422);
        }

        $account = DB::transaction(function () use ($tokenRecord, $cnpjDigits, $email, $contactName, $validated) {
            $tokenRecord->forceFill(['used_at' => now()])->save();

            CompanyFirstAccessToken::whereNull('used_at')
                ->where(function ($q) use ($cnpjDigits, $email) {
                    $q->where('cnpj_digits', $cnpjDigits)->orWhere('email', $email);
                })
                ->update(['used_at' => now()]);

            return CompanyAccount::create([
                'gio_empresa_id' => $tokenRecord->gio_empresa_id,
                'cnpj_digits' => $cnpjDigits,
                'company_name' => $tokenRecord->company_name,
                'email' => $email,
                'contact_name' => $contactName,
                'password' => Hash::make((string) $validated['password']),
                'is_active' => true,
                'last_login_at' => now(),
            ]);
        });

        // Só depois do commit no banco: envia boas-vindas de forma não-bloqueante (com fila_emails)
        $this->emailDelivery->dispatchWelcomeEmail($account);

        $session = $this->issueSession($account, $request, true);

        return response()->json([
            'token' => $session['plain_token'],
            'expires_at' => $session['expires_at'],
            'empresa' => $this->serializeAccount($account),
        ], 201);
    }

    /**
     * Etapa 1 de Esqueceu sua senha: localiza a conta corporativa já cadastrada (por CNPJ ou e-mail)
     * e envia um código numérico de 6 dígitos por `giosuporte@obras.rj.gov.br` para o e-mail já cadastrado.
     */
    public function requestPasswordResetToken(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => 'required|string|max:190',
        ], [
            'identifier.required' => 'Informe o CNPJ ou e-mail corporativo cadastrado.',
        ]);

        $rawIdentifier = trim((string) $validated['identifier']);
        $account = $this->findAccountByIdentifier($rawIdentifier);

        if ($account === null) {
            return response()->json([
                'message' => 'Nenhuma conta cadastrada foi localizada para este CNPJ ou e-mail corporativo. Caso seja seu primeiro acesso, utilize "Primeiro acesso".',
            ], 422);
        }

        if (!$account->is_active) {
            return response()->json([
                'message' => 'O acesso desta empresa está temporariamente inativo. Contate a SUBFISCO.',
            ], 403);
        }

        CompanyPasswordResetToken::where('company_account_id', $account->id)
            ->whereNull('used_at')
            ->update(['used_at' => now()]);

        $plainCode = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $cnpjFormatted = GioIntegrationService::formatCnpj($account->cnpj_digits);
        $supportEmail = (string) config(
            'mail.gio_support_address',
            CompanyPasswordResetTokenMail::SENDER_EMAIL
        );

        $tokenRecord = CompanyPasswordResetToken::create([
            'company_account_id' => $account->id,
            'cnpj_digits' => $account->cnpj_digits,
            'email' => $account->email,
            'token_hash' => hash('sha256', $plainCode),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(self::PASSWORD_RESET_TOKEN_TTL_MINUTES),
            'ip_address' => $request->ip(),
        ]);

        $deliveryEmail = $this->resolveTestCompanyDeliveryEmail($account->cnpj_digits, $account->email);

        try {
            Mail::to($deliveryEmail)->send(new CompanyPasswordResetTokenMail(
                companyName: $account->company_name,
                cnpjFormatted: $cnpjFormatted,
                token: $plainCode,
                expiresInMinutes: self::PASSWORD_RESET_TOKEN_TTL_MINUTES,
            ));
        } catch (Throwable $e) {
            $tokenRecord->delete();
            Log::error('Falha ao enviar código de redefinição de senha via ' . $supportEmail . ': ' . $e->getMessage());

            return response()->json([
                'message' => "Não foi possível enviar o e-mail de validação por {$supportEmail} no momento. Tente novamente em instantes.",
            ], 503);
        }

        $mailer = (string) config('mail.default', 'log');
        $exposeDevToken = !app()->isProduction()
            && (bool) config('app.debug', false)
            && in_array($mailer, ['log', 'array'], true);

        $payload = [
            'sent' => true,
            'sender' => $supportEmail,
            'email_masked' => $this->maskEmail($deliveryEmail),
            'empresa' => [
                'id_empresa' => (int) $account->gio_empresa_id,
                'nome_empresa' => $account->company_name,
                'cnpj' => $cnpjFormatted,
            ],
            'expires_in_minutes' => self::PASSWORD_RESET_TOKEN_TTL_MINUTES,
            'resend_cooldown_seconds' => self::PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
            'mail_driver' => $mailer,
        ];

        if ($deliveryEmail !== $account->email) {
            $payload['delivered_to'] = $deliveryEmail;
        }

        if ($exposeDevToken) {
            $payload['dev_token'] = $plainCode;
        }

        return response()->json($payload);
    }

    /**
     * Etapa 2 de Esqueceu sua senha: valida o token de 6 dígitos recebido no e-mail corporativo
     * e libera um ticket temporário de uso único para a aba de alteração de senha.
     */
    public function verifyPasswordResetToken(Request $request): JsonResponse
    {
        $supportEmail = (string) config(
            'mail.gio_support_address',
            CompanyPasswordResetTokenMail::SENDER_EMAIL
        );

        $validated = $request->validate([
            'identifier' => 'required|string|max:190',
            'token' => 'required|string|max:16',
        ], [
            'identifier.required' => 'Informe o CNPJ ou e-mail corporativo cadastrado.',
            'token.required' => "Informe o código de validação enviado por {$supportEmail}.",
        ]);

        $tokenDigits = preg_replace('/\D+/', '', (string) $validated['token']) ?? '';
        if (strlen($tokenDigits) !== 6) {
            return response()->json([
                'message' => 'O código de validação deve conter exatamente 6 dígitos numéricos.',
            ], 422);
        }

        $account = $this->findAccountByIdentifier(trim((string) $validated['identifier']));
        if ($account === null) {
            return response()->json([
                'message' => 'Nenhuma conta cadastrada foi localizada para este CNPJ ou e-mail corporativo.',
            ], 422);
        }

        if (!$account->is_active) {
            return response()->json([
                'message' => 'O acesso desta empresa está temporariamente inativo. Contate a SUBFISCO.',
            ], 403);
        }

        $tokenRecord = CompanyPasswordResetToken::where('company_account_id', $account->id)
            ->whereNull('used_at')
            ->whereNull('verified_at')
            ->latest('id')
            ->first();

        if ($tokenRecord === null) {
            return response()->json([
                'message' => "Nenhum código ativo encontrado para esta conta. Solicite o envio por {$supportEmail}.",
            ], 422);
        }

        if ($tokenRecord->expires_at->isPast()) {
            $tokenRecord->forceFill(['used_at' => now()])->save();

            return response()->json([
                'message' => 'O código de validação expirou (validade de 15 minutos). Solicite um novo código.',
            ], 422);
        }

        if ($tokenRecord->attempts >= self::PASSWORD_RESET_MAX_ATTEMPTS) {
            $tokenRecord->forceFill(['used_at' => now()])->save();

            return response()->json([
                'message' => 'Limite de tentativas excedido para este código. Solicite um novo código de validação.',
            ], 422);
        }

        if (!hash_equals($tokenRecord->token_hash, hash('sha256', $tokenDigits))) {
            $tokenRecord->increment('attempts');
            $remaining = max(0, self::PASSWORD_RESET_MAX_ATTEMPTS - (int) $tokenRecord->fresh()->attempts);

            if ($remaining === 0) {
                $tokenRecord->forceFill(['used_at' => now()])->save();

                return response()->json([
                    'message' => 'Código incorreto e limite de tentativas atingido. Solicite um novo código de validação.',
                ], 422);
            }

            return response()->json([
                'message' => "Código de validação inválido. Confira o e-mail enviado por {$supportEmail} ({$remaining} tentativa(s) restante(s)).",
            ], 422);
        }

        $plainTicket = self::RESET_TICKET_PREFIX . bin2hex(random_bytes(24));
        $tokenRecord->forceFill([
            'verified_at' => now(),
            'reset_ticket_hash' => hash('sha256', $plainTicket),
            'reset_ticket_expires_at' => now()->addMinutes(self::PASSWORD_RESET_TICKET_TTL_MINUTES),
        ])->save();

        return response()->json([
            'verified' => true,
            'reset_ticket' => $plainTicket,
            'expires_in_minutes' => self::PASSWORD_RESET_TICKET_TTL_MINUTES,
            'email_masked' => $this->maskEmail($account->email),
            'empresa' => [
                'id_empresa' => (int) $account->gio_empresa_id,
                'nome_empresa' => $account->company_name,
                'cnpj' => GioIntegrationService::formatCnpj($account->cnpj_digits),
            ],
        ]);
    }

    /**
     * Etapa 3 de Esqueceu sua senha: recebe o ticket verificado na Etapa 2 e altera a senha
     * conforme o padrão forte obrigatório, revogando sessões anteriores da empresa.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'reset_ticket' => 'required|string|max:120',
            'password' => $this->strongPasswordRules(),
        ], [
            'reset_ticket.required' => 'Confirme o código de validação enviado por e-mail antes de alterar a senha.',
            'password.required' => 'Informe a nova senha.',
            'password.min' => self::PASSWORD_POLICY_MESSAGE,
            'password.confirmed' => 'A confirmação de senha não confere.',
        ]);

        $plainTicket = trim((string) $validated['reset_ticket']);
        if (!str_starts_with($plainTicket, self::RESET_TICKET_PREFIX)) {
            return response()->json([
                'message' => 'Sessão de alteração de senha inválida. Solicite um novo código de validação.',
            ], 422);
        }

        $tokenRecord = CompanyPasswordResetToken::with('account')
            ->where('reset_ticket_hash', hash('sha256', $plainTicket))
            ->whereNotNull('verified_at')
            ->whereNull('used_at')
            ->first();

        if ($tokenRecord === null || $tokenRecord->account === null) {
            return response()->json([
                'message' => 'Sessão de alteração de senha inválida ou já utilizada. Solicite um novo código de validação.',
            ], 422);
        }

        if ($tokenRecord->reset_ticket_expires_at === null || $tokenRecord->reset_ticket_expires_at->isPast()) {
            $tokenRecord->forceFill(['used_at' => now()])->save();

            return response()->json([
                'message' => 'O tempo para alteração de senha expirou. Solicite um novo código de validação.',
            ], 422);
        }

        $account = $tokenRecord->account;
        if (!$account->is_active) {
            return response()->json([
                'message' => 'O acesso desta empresa está temporariamente inativo. Contate a SUBFISCO.',
            ], 403);
        }

        DB::transaction(function () use ($account, $tokenRecord, $validated) {
            $account->forceFill([
                'password' => Hash::make((string) $validated['password']),
            ])->save();

            $tokenRecord->forceFill(['used_at' => now()])->save();

            CompanyPasswordResetToken::where('company_account_id', $account->id)
                ->whereNull('used_at')
                ->update(['used_at' => now()]);

            // Revoga sessões anteriores para garantir segurança após troca de senha
            CompanySession::where('company_account_id', $account->id)->delete();
        });

        return response()->json([
            'reset' => true,
            'message' => 'Senha alterada com sucesso! Utilize sua nova senha para entrar.',
            'empresa' => [
                'id_empresa' => (int) $account->gio_empresa_id,
                'nome_empresa' => $account->company_name,
                'cnpj' => GioIntegrationService::formatCnpj($account->cnpj_digits),
            ],
        ]);
    }

    /**
     * Encerra a sessão ativa da empresa revogando o token no banco local.
     */
    public function logout(Request $request): JsonResponse
    {
        $token = $request->bearerToken() ?: (string) $request->query('token', '');
        if ($token !== '' && str_starts_with($token, self::TOKEN_PREFIX)) {
            CompanySession::where('token_hash', hash('sha256', $token))->delete();
        }

        return response()->json([
            'logged_out' => true,
        ]);
    }

    /**
     * Resolve empresa de teste configurada no `.env` (exclusivamente fora de produção),
     * permitindo validar o fluxo completo de primeiro acesso sem gravar nada em `db_sgo_homo`.
     *
     * @return array{id_empresa: int, nome_empresa: string, cnpj: string, cnpj_digits: string}|'email_mismatch'|null
     */
    protected function matchConfiguredTestCompany(string $cnpjDigits, string $email): array|string|null
    {
        if (app()->isProduction() || !config('services.gio.test_company.enabled', false)) {
            return null;
        }

        $cfgCnpj = preg_replace('/\D+/', '', (string) config('services.gio.test_company.cnpj', '')) ?? '';
        if (strlen($cfgCnpj) !== 14 || $cnpjDigits !== $cfgCnpj) {
            return null;
        }

        $cfgEmail = mb_strtolower(trim((string) config('services.gio.test_company.email', '')));
        $cfgRedirectEmail = mb_strtolower(trim((string) config('services.gio.test_company.redirect_email', '')));
        if ($cfgRedirectEmail === '' && $cfgEmail !== '' && $email !== $cfgEmail) {
            return 'email_mismatch';
        }

        $cfgId = (int) config('services.gio.test_company.id', 990001);
        $cfgName = trim((string) config('services.gio.test_company.name', 'EMPRESA TESTE HOMOLOGACAO LTDA'))
            ?: 'EMPRESA TESTE HOMOLOGACAO LTDA';

        return [
            'id_empresa' => $cfgId > 0 ? $cfgId : 990001,
            'nome_empresa' => $cfgName,
            'cnpj' => GioIntegrationService::formatCnpj($cfgCnpj),
            'cnpj_digits' => $cfgCnpj,
        ];
    }

    /**
     * Em ambientes não produtivos, redireciona o destinatário de entrega de e-mail do CNPJ de teste
     * quando `GIO_TEST_COMPANY_REDIRECT_EMAIL` está configurado (permitindo informar um e-mail corporativo
     * fictício no cadastro enquanto o token é entregue na caixa pessoal de homologação).
     */
    protected function resolveTestCompanyDeliveryEmail(string $cnpjDigits, string $corporateEmail): string
    {
        if (app()->isProduction() || !config('services.gio.test_company.enabled', false)) {
            return $corporateEmail;
        }

        $cfgCnpj = preg_replace('/\D+/', '', (string) config('services.gio.test_company.cnpj', '')) ?? '';
        $cfgRedirectEmail = mb_strtolower(trim((string) config('services.gio.test_company.redirect_email', '')));

        if (strlen($cfgCnpj) === 14 && $cnpjDigits === $cfgCnpj && $cfgRedirectEmail !== '') {
            return $cfgRedirectEmail;
        }

        return $corporateEmail;
    }

    protected function isPersonalEmailDomain(string $email): bool
    {
        $parts = explode('@', mb_strtolower(trim($email)), 2);
        if (count($parts) !== 2) {
            return false;
        }

        return in_array(trim($parts[1]), self::PERSONAL_EMAIL_DOMAINS, true);
    }

    /**
     * Tenta autenticar uma empresa que já tenha vínculo `empresa.id_usuario -> users` no banco do GIO (somente leitura).
     */
    protected function authenticateViaGioLinkedUser(
        string $emailCandidate,
        string $cnpjDigits,
        string $password
    ): ?CompanyAccount {
        if (!$this->gioService->checkDatabaseStatus()['connected']) {
            return null;
        }

        try {
            $query = DB::connection('gio')
                ->table('empresa as e')
                ->join('users as u', 'u.id', '=', 'e.id_usuario')
                ->where('u.is_active', true)
                ->select([
                    'e.id_empresa',
                    'e.nome_empresa',
                    'e.cnpj',
                    'u.email',
                    'u.name as user_name',
                    'u.password',
                ]);

            if (strlen($cnpjDigits) === 14) {
                $query->whereRaw("regexp_replace(coalesce(e.cnpj, ''), '\\D', '', 'g') = ?", [$cnpjDigits]);
            } elseif (str_contains($emailCandidate, '@')) {
                $query->whereRaw('lower(u.email) = ?', [$emailCandidate]);
            } else {
                return null;
            }

            $row = $query->first();
            if (!$row || empty($row->password) || !Hash::check($password, (string) $row->password)) {
                return null;
            }

            $digits = preg_replace('/\D+/', '', (string) $row->cnpj) ?? '';
            if (strlen($digits) !== 14) {
                return null;
            }

            return CompanyAccount::updateOrCreate(
                ['gio_empresa_id' => (int) $row->id_empresa],
                [
                    'cnpj_digits' => $digits,
                    'company_name' => trim((string) $row->nome_empresa),
                    'email' => mb_strtolower(trim((string) $row->email)),
                    'contact_name' => trim((string) ($row->user_name ?? '')) ?: null,
                    'password' => (string) $row->password,
                    'is_active' => true,
                    'last_login_at' => now(),
                ]
            );
        } catch (Exception $e) {
            Log::info('Fallback login empresa via GIO DB ignorado: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * @return array{plain_token: string, expires_at: string}
     */
    protected function issueSession(CompanyAccount $account, Request $request, bool $remember): array
    {
        $plainToken = self::TOKEN_PREFIX . bin2hex(random_bytes(32));
        $expiresAt = $remember ? now()->addDays(7) : now()->addHours(24);

        CompanySession::create([
            'company_account_id' => $account->id,
            'token_hash' => hash('sha256', $plainToken),
            'expires_at' => $expiresAt,
            'last_used_at' => now(),
            'ip_address' => $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 250) ?: null,
        ]);

        $account->forceFill(['last_login_at' => now()])->save();

        return [
            'plain_token' => $plainToken,
            'expires_at' => $expiresAt->toIso8601String(),
        ];
    }

    protected function findAccountByIdentifier(string $rawIdentifier): ?CompanyAccount
    {
        $emailCandidate = mb_strtolower($rawIdentifier);
        $cnpjDigits = preg_replace('/\D+/', '', $rawIdentifier) ?? '';

        if (str_contains($rawIdentifier, '@')) {
            return CompanyAccount::where('email', $emailCandidate)->first();
        }

        if (strlen($cnpjDigits) === 14) {
            return CompanyAccount::where('cnpj_digits', $cnpjDigits)->first();
        }

        return CompanyAccount::where('email', $emailCandidate)->first();
    }

    /**
     * Regras compartilhadas do padrão obrigatório de senha (mín. 8 chars, 1 maiúscula, 1 minúscula, 1 número e 1 caractere especial).
     *
     * @return array<int, string|Closure>
     */
    protected function strongPasswordRules(): array
    {
        return [
            'required',
            'string',
            'min:8',
            'max:100',
            'confirmed',
            static function (string $attribute, mixed $value, Closure $fail): void {
                $pwd = (string) $value;
                $hasUpper = preg_match('/\p{Lu}/u', $pwd) === 1;
                $hasLower = preg_match('/\p{Ll}/u', $pwd) === 1;
                $hasDigit = preg_match('/\d/', $pwd) === 1;
                $hasSpecial = preg_match('/[^\p{L}\p{N}\s]/u', $pwd) === 1;

                if (!$hasUpper || !$hasLower || !$hasDigit || !$hasSpecial) {
                    $fail(self::PASSWORD_POLICY_MESSAGE);
                }
            },
        ];
    }

    protected function maskEmail(string $email): string
    {
        $parts = explode('@', trim($email), 2);
        if (count($parts) !== 2) {
            return $email;
        }

        [$local, $domain] = $parts;
        $len = mb_strlen($local);
        if ($len <= 2) {
            return mb_substr($local, 0, 1) . '***@' . $domain;
        }

        if ($len <= 4) {
            return mb_substr($local, 0, 1) . '***' . mb_substr($local, -1) . '@' . $domain;
        }

        return mb_substr($local, 0, 2) . '***' . mb_substr($local, -2) . '@' . $domain;
    }

    protected function serializeAccount(CompanyAccount $account): array
    {
        return [
            'id_empresa' => (int) $account->gio_empresa_id,
            'nome_empresa' => $account->company_name,
            'cnpj' => GioIntegrationService::formatCnpj($account->cnpj_digits),
            'email' => $account->email,
            'contact_name' => $account->contact_name,
        ];
    }
}
