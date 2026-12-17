<?php

declare(strict_types=1);

namespace App\Services;

use App\Mail\CompanyWelcomeMail;
use App\Models\CompanyAccount;
use App\Models\EmailQueueItem;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\View;
use Throwable;

/**
 * Orquestra o envio resiliente de e-mails institucionais com persistência na tabela `fila_emails`
 * e política de até 3 tentativas com espera crescente (2 min -> 10 min -> 30 min).
 *
 * Nunca bloqueia o cadastro/ativação da empresa em caso de falha do servidor Zimbra/SMTP
 * e nunca grava senhas ou tokens em logs ou na fila.
 */
class EmailDeliveryService
{
    /** @var array<int, int> Minutos de espera por tentativa falha */
    private const BACKOFF_MINUTES = [
        1 => 2,
        2 => 10,
        3 => 30,
    ];

    public function dispatchWelcomeEmail(CompanyAccount $account): EmailQueueItem
    {
        $cnpjFormatted = GioIntegrationService::formatCnpj($account->cnpj_digits);
        $loginUrl = (string) config('services.zimbra.app_login_url', rtrim((string) config('app.url', 'http://localhost:5174'), '/') . '/login');
        $supportEmail = (string) config('mail.gio_support_address', CompanyWelcomeMail::SENDER_EMAIL);

        $viewData = [
            'companyName' => $account->company_name,
            'cnpjFormatted' => $cnpjFormatted,
            'corporateEmail' => $account->email,
            'loginUrl' => $loginUrl,
            'supportEmail' => $supportEmail,
        ];

        $subject = 'GIO Empresas — Seu acesso corporativo foi ativado';
        $textBody = View::make('emails.company-welcome-text', $viewData)->render();
        $htmlBody = View::make('emails.company-welcome', $viewData)->render();

        $deliveryEmail = $account->email;
        if (!app()->isProduction() && config('services.gio.test_company.enabled', false)) {
            $cfgCnpj = preg_replace('/\D+/', '', (string) config('services.gio.test_company.cnpj', '')) ?? '';
            $cfgRedirectEmail = mb_strtolower(trim((string) config('services.gio.test_company.redirect_email', '')));
            if (strlen($cfgCnpj) === 14 && $account->cnpj_digits === $cfgCnpj && $cfgRedirectEmail !== '') {
                $deliveryEmail = $cfgRedirectEmail;
            }
        }

        $queueItem = EmailQueueItem::create([
            'tipo' => 'boas_vindas_empresa',
            'destinatario' => $deliveryEmail,
            'assunto' => $subject,
            'texto' => $textBody,
            'html' => $htmlBody,
            'status' => EmailQueueItem::STATUS_PENDENTE,
            'tentativas' => 0,
            'max_tentativas' => 3,
            'proxima_tentativa_em' => now(),
        ]);

        $mailable = new CompanyWelcomeMail(
            companyName: $account->company_name,
            cnpjFormatted: $cnpjFormatted,
            corporateEmail: $account->email,
            loginUrl: $loginUrl,
        );

        try {
            Mail::to($deliveryEmail)->send($mailable);
            $queueItem->forceFill([
                'status' => EmailQueueItem::STATUS_ENVIADO,
                'tentativas' => 1,
                'ultimo_erro' => null,
                'proxima_tentativa_em' => null,
                'enviado_em' => now(),
            ])->save();

            Log::info('E-mail de boas-vindas enviado com sucesso.', [
                'tipo' => $queueItem->tipo,
                'destinatario' => $deliveryEmail,
                'fila_id' => $queueItem->id,
            ]);
        } catch (Throwable $e) {
            $this->recordFailure($queueItem, $e);
        }

        return $queueItem;
    }

    /**
     * Reprocessa e-mails pendentes na tabela `fila_emails` respeitando `proxima_tentativa_em` e `max_tentativas`.
     *
     * @return array{processed: int, sent: int, failed: int}
     */
    public function processPending(int $limit = 20): array
    {
        $items = EmailQueueItem::where('status', EmailQueueItem::STATUS_PENDENTE)
            ->whereColumn('tentativas', '<', 'max_tentativas')
            ->where(function ($q) {
                $q->whereNull('proxima_tentativa_em')
                    ->orWhere('proxima_tentativa_em', '<=', now());
            })
            ->orderBy('id')
            ->limit(max(1, $limit))
            ->get();

        $processed = 0;
        $sent = 0;
        $failed = 0;

        foreach ($items as $item) {
            $processed++;
            try {
                $this->sendQueueItem($item);
                $item->forceFill([
                    'status' => EmailQueueItem::STATUS_ENVIADO,
                    'tentativas' => $item->tentativas + 1,
                    'ultimo_erro' => null,
                    'proxima_tentativa_em' => null,
                    'enviado_em' => now(),
                ])->save();
                $sent++;

                Log::info('E-mail da fila entregue com sucesso.', [
                    'fila_id' => $item->id,
                    'tipo' => $item->tipo,
                    'destinatario' => $item->destinatario,
                    'tentativas' => $item->tentativas,
                ]);
            } catch (Throwable $e) {
                $this->recordFailure($item, $e);
                $failed++;
            }
        }

        return [
            'processed' => $processed,
            'sent' => $sent,
            'failed' => $failed,
        ];
    }

    protected function sendQueueItem(EmailQueueItem $item): void
    {
        $fromAddress = (string) config('mail.gio_support_address', CompanyWelcomeMail::SENDER_EMAIL);
        $fromName = (string) config('mail.gio_support_name', CompanyWelcomeMail::SENDER_NAME);

        Mail::send([], [], function ($message) use ($item, $fromAddress, $fromName) {
            $message->from($fromAddress, $fromName)
                ->replyTo($fromAddress, $fromName)
                ->to($item->destinatario)
                ->subject($item->assunto)
                ->text($item->texto);

            if ($item->html !== null && trim($item->html) !== '') {
                $message->html($item->html);
            }
        });
    }

    protected function recordFailure(EmailQueueItem $item, Throwable $e): void
    {
        $attempts = $item->tentativas + 1;
        $exhausted = $attempts >= $item->max_tentativas;
        $waitMinutes = self::BACKOFF_MINUTES[$attempts] ?? 30;
        $errorMsg = mb_substr($e->getMessage(), 0, 1000);

        $item->forceFill([
            'status' => $exhausted ? EmailQueueItem::STATUS_FALHOU : EmailQueueItem::STATUS_PENDENTE,
            'tentativas' => $attempts,
            'ultimo_erro' => $errorMsg,
            'proxima_tentativa_em' => $exhausted ? null : now()->addMinutes($waitMinutes),
        ])->save();

        Log::warning('Falha ao enviar e-mail; registro mantido em fila_emails.', [
            'fila_id' => $item->id,
            'tipo' => $item->tipo,
            'destinatario' => $item->destinatario,
            'tentativas' => $attempts,
            'status' => $item->status,
            'erro' => $errorMsg,
        ]);
    }
}
