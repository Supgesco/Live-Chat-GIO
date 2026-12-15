<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\EmailDeliveryService;
use Illuminate\Console\Command;

class ProcessEmailQueueCommand extends Command
{
    protected $signature = 'gio:process-email-queue {--limit=20 : Máximo de e-mails pendentes por execução}';

    protected $description = 'Reprocessa e-mails pendentes na tabela fila_emails (até 3 tentativas com backoff crescente).';

    public function handle(EmailDeliveryService $delivery): int
    {
        $limit = max(1, (int) $this->option('limit'));
        $stats = $delivery->processPending($limit);

        $this->info(sprintf(
            'fila_emails processada: %d avaliado(s), %d enviado(s), %d com falha.',
            $stats['processed'],
            $stats['sent'],
            $stats['failed'],
        ));

        return self::SUCCESS;
    }
}
