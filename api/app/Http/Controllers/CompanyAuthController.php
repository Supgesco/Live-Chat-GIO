<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\CompanyAccount;
use App\Models\CompanySession;
use App\Services\ContentModerationService;
use App\Services\GioAccessService;
use App\Services\GioIntegrationService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;

class CompanyAuthController extends Controller
{
    public const TOKEN_PREFIX = 'gioemp_';

    public function __construct(
        protected GioIntegrationService $gioService,
        protected GioAccessService $accessService,
        protected ContentModerationService $moderation,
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
            'password' => 'required|string|min:4|max:120',
            'remember' => 'nullable|boolean',
        ]);

        $rawIdentifier = trim((string) $validated['identifier']);
        $password = (string) $validated['password'];
        $remember = (bool) ($validated['remember'] ?? false);

        $emailCandidate = mb_strtolower($rawIdentifier);
        $cnpjDigits = preg_replace('/\D+/', '', $rawIdentifier) ?? '';

        $account = null;
        if (str_contains($rawIdentifier, '@')) {
            $account = CompanyAccount::where('email', $emailCandidate)->first();
        } elseif (strlen($cnpjDigits) === 14) {
            $account = CompanyAccount::where('cnpj_digits', $cnpjDigits)->first();
        } else {
            $account = CompanyAccount::where('email', $emailCandidate)->first();
        }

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
     * Primeiro acesso da empresa: valida o CNPJ no cadastro oficial de empresas do GIO (somente leitura)
     * e cria a credencial local no GIO Empresas.
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'cnpj' => 'required|string|max:30',
            'email' => 'required|email|max:190',
            'contact_name' => 'nullable|string|max:150',
            'password' => 'required|string|min:6|max:100|confirmed',
        ], [
            'password.min' => 'A senha deve conter pelo menos 6 caracteres.',
            'password.confirmed' => 'A confirmação de senha não confere.',
            'email.email' => 'Informe um endereço de e-mail corporativo válido.',
        ]);

        $cnpjDigits = preg_replace('/\D+/', '', (string) $validated['cnpj']) ?? '';
        if (strlen($cnpjDigits) !== 14) {
            return response()->json([
                'message' => 'Informe um CNPJ válido com 14 dígitos.',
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

        if (CompanyAccount::where('gio_empresa_id', $gioCompany['id_empresa'])->exists()) {
            return response()->json([
                'message' => 'Esta empresa já possui acesso ativado. Utilize o CNPJ ou e-mail cadastrado para entrar.',
            ], 422);
        }

        $account = CompanyAccount::create([
            'gio_empresa_id' => $gioCompany['id_empresa'],
            'cnpj_digits' => $cnpjDigits,
            'company_name' => $gioCompany['nome_empresa'],
            'email' => $email,
            'contact_name' => $contactName,
            'password' => Hash::make((string) $validated['password']),
            'is_active' => true,
            'last_login_at' => now(),
        ]);

        $session = $this->issueSession($account, $request, true);

        return response()->json([
            'token' => $session['plain_token'],
            'expires_at' => $session['expires_at'],
            'empresa' => $this->serializeAccount($account),
        ], 201);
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
