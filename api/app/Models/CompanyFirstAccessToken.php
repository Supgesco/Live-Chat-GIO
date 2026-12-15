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
        'expires_at',
        'used_at',
        'ip_address',
    ];

    protected $hidden = [
        'token_hash',
    ];

    protected $casts = [
        'gio_empresa_id' => 'integer',
        'attempts' => 'integer',
        'expires_at' => 'datetime',
        'used_at' => 'datetime',
    ];
}
