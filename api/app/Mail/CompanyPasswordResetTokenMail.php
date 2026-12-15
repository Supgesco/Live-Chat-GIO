<?php

declare(strict_types=1);

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class CompanyPasswordResetTokenMail extends Mailable
{
    use Queueable, SerializesModels;

    public const SENDER_EMAIL = 'giosuporte@obras.rj.gov.br';
    public const SENDER_NAME = 'GIO Suporte — SEIOP';

    public function __construct(
        public readonly string $companyName,
        public readonly string $cnpjFormatted,
        public readonly string $token,
        public readonly int $expiresInMinutes = 15,
    ) {
    }

    public function envelope(): Envelope
    {
        $fromAddress = (string) config('mail.gio_support_address', self::SENDER_EMAIL);
        $fromName = (string) config('mail.gio_support_name', self::SENDER_NAME);

        return new Envelope(
            from: new Address($fromAddress, $fromName),
            replyTo: [new Address($fromAddress, $fromName)],
            subject: 'GIO Empresas — Código de validação para redefinição de senha',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.company-password-reset-token',
            text: 'emails.company-password-reset-token-text',
            with: [
                'companyName' => $this->companyName,
                'cnpjFormatted' => $this->cnpjFormatted,
                'token' => $this->token,
                'tokenSpaced' => substr($this->token, 0, 3) . ' ' . substr($this->token, 3),
                'expiresInMinutes' => $this->expiresInMinutes,
                'supportEmail' => (string) config('mail.gio_support_address', self::SENDER_EMAIL),
            ],
        );
    }
}
