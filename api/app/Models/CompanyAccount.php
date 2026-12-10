<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CompanyAccount extends Model
{
    protected $fillable = [
        'gio_empresa_id',
        'cnpj_digits',
        'company_name',
        'email',
        'contact_name',
        'password',
        'is_active',
        'last_login_at',
    ];

    protected $hidden = [
        'password',
    ];

    protected $casts = [
        'gio_empresa_id' => 'integer',
        'is_active' => 'boolean',
        'last_login_at' => 'datetime',
    ];

    public function sessions(): HasMany
    {
        return $this->hasMany(CompanySession::class);
    }
}
