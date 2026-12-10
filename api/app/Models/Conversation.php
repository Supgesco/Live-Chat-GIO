<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Conversation extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'type',
        'title',
        'subtitle',
        'description',
        'obra_id',
        'gio_empresa_id',
        'cnpj',
        'processo_sei',
        'municipio',
        'protocol',
        'current_sector',
        'status',
        'conclusion_status',
        'forwarding_history',
    ];

    protected $casts = [
        'forwarding_history' => 'array',
        'obra_id' => 'integer',
        'gio_empresa_id' => 'integer',
    ];

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class)->latest();
    }

    public function participants(): HasMany
    {
        return $this->hasMany(ConversationParticipant::class);
    }
}
