<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EmailQueueItem extends Model
{
    protected $table = 'fila_emails';

    public const STATUS_PENDENTE = 'pendente';
    public const STATUS_ENVIADO = 'enviado';
    public const STATUS_FALHOU = 'falhou';

    protected $fillable = [
        'tipo',
        'destinatario',
        'assunto',
        'texto',
        'html',
        'status',
        'tentativas',
        'max_tentativas',
        'ultimo_erro',
        'proxima_tentativa_em',
        'enviado_em',
    ];

    protected $casts = [
        'tentativas' => 'integer',
        'max_tentativas' => 'integer',
        'proxima_tentativa_em' => 'datetime',
        'enviado_em' => 'datetime',
    ];
}
