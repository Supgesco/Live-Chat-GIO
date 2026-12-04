<?php

declare(strict_types=1);

namespace App\Services;

/**
 * Filtro invisível de moderação de conteúdo (anti-xingamentos e palavras de baixo-calão em PT-BR).
 * Atua estritamente no servidor, sem expor o dicionário nem os termos bloqueados na interface.
 */
class ContentModerationService
{
    public const BLOCKED_MESSAGE = 'Sua mensagem contém termos inadequados e não pôde ser enviada. Utilize linguagem formal e respeitosa.';

    /**
     * Expressões compostas proibidas (já normalizadas: sem acentos e em minúsculas).
     *
     * @var list<string>
     */
    private const BLOCKED_PHRASES = [
        'filho da puta',
        'filha da puta',
        'filhos da puta',
        'filhas da puta',
        'vai tomar no cu',
        'tomar no cu',
        'toma no cu',
        'tomar no c*',
        'pau no cu',
        'vai se foder',
        'vai se fuder',
        'va se foder',
        'va se fuder',
        'se foder',
        'se fuder',
        'foda se',
        'foda-se',
        'fodase',
        'vai a merda',
        'vai pra merda',
        'vai pro inferno',
        'vai pra casa do caralho',
        'casa do caralho',
        'puta que pariu',
        'pqp',
        'vai se ferrar',
        'lixo humano',
        'cala a boca',
        'calem a boca',
        'seu merda',
        'sua merda',
        'seu lixo',
        'sua vadia',
        'seu verme',
        'seu bosta',
        'sua piranha',
        'chupa rola',
        'chupa pau',
        'dar o cu',
        'enfiar no cu',
    ];

    /**
     * Palavras isoladas de baixo-calão, palavrões e xingamentos (normalizadas, sem acentos).
     * Selecionadas cuidadosamente para evitar falsos positivos em vocabulário técnico/jurídico da SEIOP.
     *
     * @var list<string>
     */
    private const BLOCKED_WORDS = [
        // Palavrões / baixo-calão explícitos
        'porra',
        'porras',
        'caralho',
        'caralhos',
        'karalho',
        'carai',
        'caray',
        'krl',
        'krlh',
        'crlh',
        'cacete',
        'cacetes',
        'caceta',
        'puta',
        'putas',
        'puto',
        'putos',
        'putaria',
        'putarias',
        'puteiro',
        'fdp',
        'fdps',
        'vsf',
        'vtnc',
        'tnc',
        'pnc',
        'foda',
        'fodas',
        'foder',
        'fuder',
        'fodendo',
        'fudendo',
        'fodeu',
        'fudeu',
        'fodido',
        'fodida',
        'fodidos',
        'fodidas',
        'fudido',
        'fudida',
        'fudidos',
        'fudidas',
        'fodao',
        'arrombado',
        'arrombada',
        'arrombados',
        'arrombadas',
        'merda',
        'merdas',
        'bosta',
        'bostas',
        'cagar',
        'cagando',
        'cagado',
        'cagada',
        'cagao',
        'cagona',
        'cu',
        'cus',
        'cuzao',
        'cuzoes',
        'cuzona',
        'cuzinho',
        'buceta',
        'bucetas',
        'boceta',
        'bocetas',
        'bct',
        'xoxota',
        'xereca',
        'xota',
        'piroca',
        'pirocas',
        'pirocao',
        'pica',
        'picas',
        'punheta',
        'punheteiro',
        'siririca',
        'gozar',
        'gozando',
        'gozo',
        'boquete',
        'broxa',
        'brocha',

        // Xingamentos e ofensas diretas
        'desgraca',
        'desgracado',
        'desgracada',
        'desgracados',
        'desgracadas',
        'babaca',
        'babacas',
        'otario',
        'otaria',
        'otarios',
        'otarias',
        'idiota',
        'idiotas',
        'imbecil',
        'imbecis',
        'cretino',
        'cretina',
        'cretinos',
        'cretinas',
        'vagabundo',
        'vagabunda',
        'vagabundos',
        'vagabundas',
        'corno',
        'corna',
        'cornos',
        'cornas',
        'cornudo',
        'escroto',
        'escrota',
        'escrotos',
        'escrotas',
        'vadia',
        'vadias',
        'vadio',
        'vadios',
        'piranha',
        'piranhas',
        'prostituta',
        'prostitutas',
        'rapariga',
        'raparigas',
        'biscate',
        'biscates',
        'cachorra',
        'safado',
        'safada',
        'safados',
        'safadas',
        'canalha',
        'canalhas',
        'pilantra',
        'pilantras',
        'safadeza',
        'nojento',
        'nojenta',
        'nojentos',
        'nojentas',
        'verme',
        'vermes',
        'escoria',
        'retardado',
        'retardada',
        'retardados',
        'retardadas',
        'mongoloide',
        'debiloide',
        'trouxa',
        'trouxas',
        'palhaco',
        'palhaca',
        'palhacos',
        'burro',
        'burra',
        'burros',
        'burras',
        'jumento',
        'jumenta',
        'maldito',
        'maldita',
        'malditos',
        'malditas',
        'miseravel',
        'miseraveis',
        'ordinario',
        'ordinaria',
        'imprestavel',
        'inutil',
        'inuteis',
        'paspalho',
        'panaca',
        'patife',
        'estupido',
        'estupida',
        'estupidos',
        'estupidas',
        'energumenos',
        'energumeno',
        'troglodita',
        'fedorento',
        'fedorenta',
        'chifrudo',
        'chifruda',

        // Termos discriminatórios / pejorativos
        'viado',
        'viados',
        'veado',
        'viadinho',
        'bicha',
        'bichas',
        'boiola',
        'boiolao',
        'sapatona',
        'sapatao',
        'traveco',
        'macaco',
        'crioulo',
        'crioula',

        // Palavrões comuns em inglês
        'fuck',
        'fucking',
        'fucker',
        'motherfucker',
        'shit',
        'bullshit',
        'bitch',
        'bitches',
        'asshole',
        'bastard',
        'dick',
        'pussy',
        'whore',
        'slut',
        'cunt',
    ];

    /** @var array<string, true>|null */
    private ?array $wordLookup = null;

    /** @var array<string, true>|null */
    private ?array $collapsedLookup = null;

    /**
     * Verifica se algum dos textos fornecidos contém palavras proibidas ou xingamentos.
     */
    public function hasOffensiveContent(?string ...$texts): bool
    {
        foreach ($texts as $text) {
            if ($text !== null && trim($text) !== '' && $this->containsProfanity($text)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Avalia um texto contra expressões e palavras proibidas com normalização de acentos,
     * ofuscação por caracteres repetidos, pontuação intercalada e leetspeak.
     */
    public function containsProfanity(string $text): bool
    {
        $this->bootLookups();

        $normalized = $this->normalizeBase($text);
        if ($normalized === '') {
            return false;
        }

        // 1. Checagem de frases / expressões compostas na forma normalizada e decodificada
        $decodedSentence = $this->decodeSentenceLeetspeak($normalized);
        $collapsedSentence = $this->collapseRepeatedChars($decodedSentence, 1);

        foreach (self::BLOCKED_PHRASES as $phrase) {
            $phraseNorm = $this->normalizeBase($phrase);
            $phraseCollapsed = $this->collapseRepeatedChars($phraseNorm, 1);

            if (
                $this->matchesWordBoundary($decodedSentence, $phraseNorm) ||
                $this->matchesWordBoundary($collapsedSentence, $phraseCollapsed)
            ) {
                return true;
            }
        }

        // 2. Checagem de palavras ofuscadas com pontos/traços/asteriscos internos (ex: p.o.r.r.a, f-d-p, p*ta)
        $spacedLetterVariants = $this->extractObfuscatedCandidates($normalized);
        foreach ($spacedLetterVariants as $candidate) {
            if ($this->isBlockedToken($candidate)) {
                return true;
            }
        }

        // 3. Checagem token a token (preserva números puros de contrato/SEI sem falsos positivos)
        $tokens = preg_split('/[^a-z0-9@$*]+/i', $normalized, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        foreach ($tokens as $token) {
            // Ignora tokens puramente numéricos (CNPJ, contratos, protocolos SEI)
            if (preg_match('/^[0-9]+$/', $token)) {
                continue;
            }

            if ($this->isBlockedToken($token)) {
                return true;
            }
        }

        return false;
    }

    private function bootLookups(): void
    {
        if ($this->wordLookup !== null) {
            return;
        }

        $this->wordLookup = [];
        $this->collapsedLookup = [];

        foreach (self::BLOCKED_WORDS as $word) {
            $w = $this->normalizeBase($word);
            $this->wordLookup[$w] = true;
            // Guarda forma colapsada apenas para palavras com >= 4 letras para evitar colisões curtas
            if (strlen($w) >= 4) {
                $this->collapsedLookup[$this->collapseRepeatedChars($w, 1)] = true;
            }
        }
    }

    private function isBlockedToken(string $token): bool
    {
        $decoded = $this->decodeTokenLeetspeak($token);
        $clean = preg_replace('/[^a-z]+/', '', $decoded) ?? '';

        if ($clean === '') {
            return false;
        }

        // Match exato
        if (isset($this->wordLookup[$clean])) {
            return true;
        }

        // Match com letras repetidas reduzidas para no máximo 2 (ex: pooooorra -> poorra / porra)
        $collapsed2 = $this->collapseRepeatedChars($clean, 2);
        if (isset($this->wordLookup[$collapsed2])) {
            return true;
        }

        // Match com letras repetidas reduzidas para 1 (ex: caaaaralho -> caralho, pooorra -> pora -> match via collapsedLookup)
        $collapsed1 = $this->collapseRepeatedChars($clean, 1);
        if (isset($this->wordLookup[$collapsed1])) {
            return true;
        }
        if (strlen($clean) >= 4 && isset($this->collapsedLookup[$collapsed1])) {
            return true;
        }

        // Ofuscação com asterisco no meio (ex: p*ta, p*rra, c*ralho, m*rda, f*da, b*ceta)
        if (str_contains($token, '*') && strlen($clean) >= 2 && strlen($decoded) >= 4) {
            $pattern = '/^' . str_replace('\*', '[a-z]{1,2}', preg_quote($decoded, '/')) . '$/';
            foreach (array_keys($this->wordLookup ?? []) as $word) {
                if (strlen($word) >= 4 && preg_match($pattern, $word)) {
                    return true;
                }
            }
        }

        return false;
    }

    private function normalizeBase(string $text): string
    {
        $lower = mb_strtolower($text, 'UTF-8');

        $trans = [
            'á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'å' => 'a',
            'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
            'í' => 'i', 'ì' => 'i', 'î' => 'i', 'ï' => 'i',
            'ó' => 'o', 'ò' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o',
            'ú' => 'u', 'ù' => 'u', 'û' => 'u', 'ü' => 'u',
            'ç' => 'c', 'ñ' => 'n', 'ý' => 'y', 'ÿ' => 'y',
        ];

        $ascii = strtr($lower, $trans);
        $ascii = preg_replace('/\s+/u', ' ', $ascii) ?? $ascii;

        return trim($ascii);
    }

    private function decodeTokenLeetspeak(string $token): string
    {
        if (!preg_match('/[a-z@]/', $token)) {
            return $token;
        }

        return strtr($token, [
            '@' => 'a',
            '4' => 'a',
            '3' => 'e',
            '1' => 'i',
            '!' => 'i',
            '0' => 'o',
            '5' => 's',
            '$' => 's',
            '7' => 't',
        ]);
    }

    private function decodeSentenceLeetspeak(string $sentence): string
    {
        $parts = preg_split('/(\s+)/', $sentence, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [];
        foreach ($parts as $idx => $part) {
            if (trim($part) === '' || preg_match('/^[0-9.,\/-]+$/', $part)) {
                continue;
            }
            $decoded = $this->decodeTokenLeetspeak($part);
            $parts[$idx] = preg_replace('/[^a-z0-9]+/', ' ', $decoded) ?? $decoded;
        }

        return trim(preg_replace('/\s+/', ' ', implode('', $parts)) ?? '');
    }

    private function collapseRepeatedChars(string $value, int $maxRepeat): string
    {
        if ($maxRepeat <= 1) {
            return preg_replace('/([a-z])\1+/i', '$1', $value) ?? $value;
        }

        return preg_replace('/([a-z])\1{2,}/i', '$1$1', $value) ?? $value;
    }

    private function matchesWordBoundary(string $haystack, string $needle): bool
    {
        if ($needle === '') {
            return false;
        }

        $pattern = '/(?<![a-z])' . preg_quote($needle, '/') . '(?![a-z])/';
        return (bool) preg_match($pattern, $haystack);
    }

    /**
     * Detecta palavras ofuscadas com separadores entre letras (ex: "p.o.r.r.a", "f-d-p", "c_u_z_a_o", "p o r r a").
     *
     * @return list<string>
     */
    private function extractObfuscatedCandidates(string $normalized): array
    {
        $candidates = [];

        // Ex: p.o.r.r.a, f-d-p, c_a_r_a_l_h_o
        if (preg_match_all('/\b(?:[a-z0-9@][.\-_]){2,}[a-z0-9@]\b/', $normalized, $matches)) {
            foreach ($matches[0] as $m) {
                $candidates[] = preg_replace('/[.\-_]+/', '', $m) ?? '';
            }
        }

        // Ex: "p o r r a", "f d p" (sequências de letras soltas separadas por espaço)
        if (preg_match_all('/(?:^|\s)((?:[a-z]\s+){2,}[a-z])(?:\s|$)/', $normalized, $matches)) {
            foreach ($matches[1] as $m) {
                $candidates[] = preg_replace('/\s+/', '', $m) ?? '';
            }
        }

        return $candidates;
    }
}
