<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CompanyPasswordResetToken extends Model
{
    protected $fillable = [
        'company_account_id',
        'cnpj_digits',
        'email',
        'token_hash',
        'attempts',
        'expires_at',
        'verified_at',
        'reset_ticket_hash',
        'reset_ticket_expires_at',
        'used_at',
        'ip_address',
    ];

    protected $hidden = [
        'token_hash',
        'reset_ticket_hash',
    ];

    protected $casts = [
        'company_account_id' => 'integer',
        'attempts' => 'integer',
        'expires_at' => 'datetime',
        'verified_at' => 'datetime',
        'reset_ticket_expires_at' => 'datetime',
        'used_at' => 'datetime',
    ];

    public function account(): BelongsTo
    {
        return $this->belongsTo(CompanyAccount::class, 'company_account_id');
    }
}
