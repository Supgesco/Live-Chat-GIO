<?php

declare(strict_types=1);

namespace App\Mail\Transport;

use App\Services\ZimbraSoapMailer;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;
use Symfony\Component\Mime\Address;
use Symfony\Component\Mime\MessageConverter;

/**
 * Transport customizado do Laravel Mail (`MAIL_MAILER=zimbra`) sobre a SOAP API do Zimbra.
 */
class ZimbraSoapTransport extends AbstractTransport
{
    public function __construct(
        protected ZimbraSoapMailer $zimbraMailer
    ) {
        parent::__construct();
    }

    protected function doSend(SentMessage $message): void
    {
        $email = MessageConverter::toEmail($message->getOriginalMessage());

        $to = array_values(array_map(fn (Address $a) => $a->getAddress(), $email->getTo()));
        $cc = array_values(array_map(fn (Address $a) => $a->getAddress(), $email->getCc()));
        $bcc = array_values(array_map(fn (Address $a) => $a->getAddress(), $email->getBcc()));
        $subject = (string) ($email->getSubject() ?? '');

        $textBody = $email->getTextBody();
        $htmlBody = $email->getHtmlBody();

        $textString = is_string($textBody) ? $textBody : (is_string($htmlBody) ? trim(strip_tags($htmlBody)) : '');
        $htmlString = is_string($htmlBody) ? $htmlBody : null;

        $this->zimbraMailer->sendMessage(
            to: $to,
            subject: $subject,
            textBody: $textString,
            htmlBody: $htmlString,
            cc: $cc,
            bcc: $bcc,
        );
    }

    public function __toString(): string
    {
        return 'zimbra-soap';
    }
}
