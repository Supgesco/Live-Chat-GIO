<?php

declare(strict_types=1);

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * E-mail institucional de boas-vindas enviado após a criação confirmada da conta da empresa.
 * Nunca inclui senhas em texto claro e aplica escape automático do Blade em todos os campos.
 */
class CompanyWelcomeMail extends Mailable
{
    use Queueable, SerializesModels;

    public const SENDER_EMAIL = 'giosuporte@obras.rj.gov.br';
    public const SENDER_NAME = 'GIO Suporte — SEIOP';

    public function __construct(
        public readonly string $companyName,
        public readonly string $cnpjFormatted,
        public readonly string $corporateEmail,
        public readonly string $loginUrl,
    ) {
    }

    public function envelope(): Envelope
    {
        $fromAddress = (string) config('mail.gio_support_address', self::SENDER_EMAIL);
        $fromName = (string) config('mail.gio_support_name', self::SENDER_NAME);

        return new Envelope(
            from: new Address($fromAddress, $fromName),
            replyTo: [new Address($fromAddress, $fromName)],
            subject: 'GIO Empresas — Seu acesso corporativo foi ativado',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.company-welcome',
            text: 'emails.company-welcome-text',
            with: [
                'companyName' => $this->companyName,
                'cnpjFormatted' => $this->cnpjFormatted,
                'corporateEmail' => $this->corporateEmail,
                'loginUrl' => $this->loginUrl,
                'supportEmail' => (string) config('mail.gio_support_address', self::SENDER_EMAIL),
            ],
        );
    }
}
