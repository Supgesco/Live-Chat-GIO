<?php

declare(strict_types=1);

namespace App\Services;

use DOMDocument;
use DOMElement;
use DOMNode;

/**
 * Sanitizador HTML estrito (allowlist) para mensagens formatadas do chat GIO Empresas.
 * Preserva apenas tags seguras de formatação visual e remove scripts, eventos inline,
 * estilos arbitrários e protocolos perigosos (prevenção total contra XSS).
 */
class HtmlSanitizerService
{
    /** @var list<string> */
    public const ALLOWED_TAGS = [
        'b',
        'strong',
        'i',
        'em',
        'u',
        's',
        'strike',
        'del',
        'br',
        'p',
        'div',
        'ul',
        'ol',
        'li',
        'blockquote',
        'code',
        'pre',
        'mark',
        'span',
        'a',
        'h3',
        'h4',
    ];

    /** @var list<string> */
    protected const DROP_WITH_CONTENT_TAGS = [
        'script',
        'style',
        'iframe',
        'object',
        'embed',
        'form',
        'input',
        'button',
        'textarea',
        'select',
        'option',
        'svg',
        'math',
        'meta',
        'link',
        'base',
        'head',
        'title',
        'template',
        'noscript',
        'img',
        'video',
        'audio',
        'source',
        'canvas',
        'applet',
    ];

    public function containsHtml(string $value): bool
    {
        return preg_match('/<\/?[a-z][a-z0-9]*(?:\s[^>]*)?>|<!--/i', $value) === 1;
    }

    /**
     * Sanitiza conteúdo HTML permitindo somente tags seguras de formatação.
     * Textos puros (sem tags HTML) são retornados sem alteração.
     */
    public function sanitize(string $input): string
    {
        $trimmed = trim($input);
        if ($trimmed === '' || !$this->containsHtml($trimmed)) {
            return $trimmed;
        }

        $dom = new DOMDocument('1.0', 'UTF-8');
        $previousLibxml = libxml_use_internal_errors(true);

        try {
            $wrapped = '<!DOCTYPE html><html><head><meta http-equiv="Content-Type" content="text/html; charset=utf-8"></head><body><div data-gio-root="1">'
                . $trimmed
                . '</div></body></html>';

            $dom->loadHTML($wrapped, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);

            $root = null;
            foreach ($dom->getElementsByTagName('div') as $div) {
                if ($div->getAttribute('data-gio-root') === '1') {
                    $root = $div;
                    break;
                }
            }

            if ($root === null) {
                return trim(strip_tags($trimmed));
            }

            $this->sanitizeChildren($root);

            $output = '';
            foreach ($root->childNodes as $child) {
                $output .= $dom->saveHTML($child);
            }

            return trim($output);
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previousLibxml);
        }
    }

    /**
     * Extrai texto limpo (sem tags HTML) para filtro de moderação e prévia na lista lateral.
     */
    public function toPlainText(string $input): string
    {
        $sanitized = $this->sanitize($input);
        if ($sanitized === '') {
            return '';
        }

        $withBreaks = preg_replace('/<\s*br\s*\/?>|<\/\s*(p|div|li|blockquote|h[1-6]|pre)\s*>/i', ' ', $sanitized);
        $stripped = strip_tags($withBreaks ?? $sanitized);
        $decoded = html_entity_decode($stripped, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $normalized = preg_replace('/[ \t\r\n]+/', ' ', $decoded);

        return trim($normalized ?? $decoded);
    }

    protected function sanitizeChildren(DOMNode $parent): void
    {
        $children = [];
        foreach ($parent->childNodes as $child) {
            $children[] = $child;
        }

        foreach ($children as $node) {
            if ($node->nodeType === XML_COMMENT_NODE) {
                $parent->removeChild($node);
                continue;
            }

            if (!$node instanceof DOMElement) {
                continue;
            }

            $tag = strtolower($node->tagName);

            if (in_array($tag, self::DROP_WITH_CONTENT_TAGS, true)) {
                $parent->removeChild($node);
                continue;
            }

            // Sanitiza filhos primeiro antes de decidir manter ou desenvelopar
            $this->sanitizeChildren($node);

            if (!in_array($tag, self::ALLOWED_TAGS, true)) {
                $this->unwrapNode($node);
                continue;
            }

            // Remove todos os atributos não autorizados
            $validHref = null;
            if ($tag === 'a' && $node->hasAttribute('href')) {
                $candidate = trim((string) $node->getAttribute('href'));
                $cleanScheme = preg_replace('/[\x00-\x20\x7f]+/', '', $candidate) ?? '';
                if (preg_match('/^(https?:\/\/|mailto:)/i', $cleanScheme) === 1) {
                    $validHref = $candidate;
                }
            }

            while ($node->attributes->length > 0) {
                $attr = $node->attributes->item(0);
                if ($attr !== null) {
                    $node->removeAttribute($attr->nodeName);
                }
            }

            if ($tag === 'a') {
                if ($validHref === null) {
                    $this->unwrapNode($node);
                    continue;
                }
                $node->setAttribute('href', $validHref);
                $node->setAttribute('target', '_blank');
                $node->setAttribute('rel', 'noopener noreferrer');
            }
        }
    }

    protected function unwrapNode(DOMElement $node): void
    {
        $parent = $node->parentNode;
        if ($parent === null) {
            return;
        }

        while ($node->firstChild !== null) {
            $parent->insertBefore($node->firstChild, $node);
        }

        $parent->removeChild($node);
    }
}
