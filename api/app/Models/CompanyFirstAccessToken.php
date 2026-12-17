<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CompanyFirstAccessToken extends Model
{
    protected $fillable = [
        'gio_empresa_id',
        'cnpj_digits',
        'company_name',
        'email',
        'token_hash',
        'attempts',
        'verified_at',
        'activation_ticket_hash',
        'ticket_expires_at',
        'expires_at',
        'used_at',
        'ip_address',
    ];

    protected $hidden = [
        'token_hash',
        'activation_ticket_hash',
    ];

    protected $casts = [
        'gio_empresa_id' => 'integer',
        'attempts' => 'integer',
        'verified_at' => 'datetime',
        'ticket_expires_at' => 'datetime',
        'expires_at' => 'datetime',
        'used_at' => 'datetime',
    ];
}
