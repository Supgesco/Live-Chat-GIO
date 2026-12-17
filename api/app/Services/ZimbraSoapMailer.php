<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Cliente de envio de e-mails via SOAP API JSON do Zimbra (`AuthRequest` + `SendMsgRequest`).
 *
 * Boas práticas aplicadas:
 * - Credenciais exclusivamente via variáveis de ambiente (`ZIMBRA_SOAP_URL`, `ZIMBRA_USER`, `ZIMBRA_PASSWORD`);
 * - Reutiliza `authToken` em cache para cadastros em lote (com renovação automática se expirar);
 * - Mantém verificação TLS ativa (com suporte opcional a certificado CA interno via `ZIMBRA_CA_BUNDLE`);
 * - Detecta `Body.Fault` do Zimbra e propaga erro descritivo sem registrar senhas ou tokens em log.
 */
class ZimbraSoapMailer
{
    private const CACHE_KEY_PREFIX = 'gio_zimbra_soap_token:';

    public function isConfigured(): bool
    {
        return $this->soapUrl() !== '' && $this->user() !== '' && $this->password() !== '';
    }

    /**
     * Autentica na conta de serviço do Zimbra via `AuthRequest` e devolve o `authToken`.
     */
    public function authenticate(bool $forceRefresh = false): string
    {
        $soapUrl = $this->soapUrl();
        $user = $this->user();
        $password = $this->password();

        if ($soapUrl === '' || $user === '' || $password === '') {
            throw new RuntimeException(
                'Configuração Zimbra incompleta: defina ZIMBRA_SOAP_URL, ZIMBRA_USER e ZIMBRA_PASSWORD no .env.'
            );
        }

        $cacheKey = self::CACHE_KEY_PREFIX . hash('sha256', $soapUrl . '|' . $user);
        if (!$forceRefresh) {
            $cached = Cache::get($cacheKey);
            if (is_string($cached) && $cached !== '') {
                return $cached;
            }
        }

        $payload = [
            'Header' => [
                'context' => ['_jsns' => 'urn:zimbra'],
            ],
            'Body' => [
                'AuthRequest' => [
                    '_jsns' => 'urn:zimbraAccount',
                    'account' => [
                        '_content' => $user,
                        'by' => 'name',
                    ],
                    'password' => [
                        '_content' => $password,
                    ],
                ],
            ],
        ];

        $response = $this->httpClient()->post($soapUrl, $payload);
        $json = $response->json();

        if (is_array($json) && isset($json['Body']['Fault'])) {
            throw new RuntimeException($this->extractFaultMessage($json['Body']['Fault'], 'Falha de autenticação no Zimbra SOAP.'));
        }

        if (!$response->successful()) {
            throw new RuntimeException("Zimbra SOAP AuthRequest retornou HTTP {$response->status()}.");
        }

        $token = $this->extractAuthToken(is_array($json) ? $json : []);
        if ($token === '') {
            throw new RuntimeException('Zimbra SOAP AuthResponse não retornou authToken válido.');
        }

        $ttl = max(60, (int) config('services.zimbra.token_ttl_seconds', 1800));
        Cache::put($cacheKey, $token, $ttl);

        return $token;
    }

    /**
     * Envia e-mail via `SendMsgRequest` (`multipart/alternative` com text/plain e text/html).
     *
     * @param list<string> $to
     * @param list<string> $cc
     * @param list<string> $bcc
     */
    public function sendMessage(
        array $to,
        string $subject,
        string $textBody,
        ?string $htmlBody = null,
        array $cc = [],
        array $bcc = [],
    ): void {
        $recipients = [];
        foreach ($to as $addr) {
            $clean = trim($addr);
            if ($clean !== '') {
                $recipients[] = ['t' => 't', 'a' => $clean];
            }
        }
        foreach ($cc as $addr) {
            $clean = trim($addr);
            if ($clean !== '') {
                $recipients[] = ['t' => 'c', 'a' => $clean];
            }
        }
        foreach ($bcc as $addr) {
            $clean = trim($addr);
            if ($clean !== '') {
                $recipients[] = ['t' => 'b', 'a' => $clean];
            }
        }

        if (empty($recipients)) {
            throw new RuntimeException('Nenhum destinatário válido informado para envio via Zimbra SOAP.');
        }

        $token = $this->authenticate(false);

        try {
            $this->dispatchSendMsg($token, $recipients, $subject, $textBody, $htmlBody);
        } catch (RuntimeException $e) {
            // Se o token em cache expirou no Zimbra, reautentica uma única vez e reenvia
            if ($this->isAuthFaultMessage($e->getMessage())) {
                $freshToken = $this->authenticate(true);
                $this->dispatchSendMsg($freshToken, $recipients, $subject, $textBody, $htmlBody);
                return;
            }
            throw $e;
        }
    }

    /**
     * @param list<array{t: string, a: string}> $recipients
     */
    protected function dispatchSendMsg(
        string $token,
        array $recipients,
        string $subject,
        string $textBody,
        ?string $htmlBody
    ): void {
        $content = ($htmlBody !== null && trim($htmlBody) !== '')
            ? [
                'mp' => [
                    [
                        'ct' => 'multipart/alternative',
                        'mp' => [
                            ['ct' => 'text/plain', 'content' => ['_content' => $textBody]],
                            ['ct' => 'text/html', 'content' => ['_content' => $htmlBody]],
                        ],
                    ],
                ],
            ]
            : [
                'mp' => [
                    ['ct' => 'text/plain', 'content' => ['_content' => $textBody]],
                ],
            ];

        $payload = [
            'Header' => [
                'context' => [
                    '_jsns' => 'urn:zimbra',
                    'authToken' => $token,
                ],
            ],
            'Body' => [
                'SendMsgRequest' => [
                    '_jsns' => 'urn:zimbraMail',
                    'm' => array_merge([
                        'e' => $recipients,
                        'su' => ['_content' => $subject],
                    ], $content),
                ],
            ],
        ];

        $response = $this->httpClient()->post($this->soapUrl(), $payload);
        $json = $response->json();

        if (is_array($json) && isset($json['Body']['Fault'])) {
            throw new RuntimeException($this->extractFaultMessage($json['Body']['Fault'], 'Falha ao enviar e-mail via Zimbra SOAP.'));
        }

        if (!$response->successful()) {
            throw new RuntimeException("Zimbra SOAP SendMsgRequest retornou HTTP {$response->status()}.");
        }
    }

    protected function httpClient(): PendingRequest
    {
        $timeout = max(5, (int) config('services.zimbra.timeout', 30));
        $caBundle = trim((string) config('services.zimbra.ca_bundle', ''));

        $options = [
            'verify' => $caBundle !== '' ? $caBundle : true,
        ];

        return Http::acceptJson()
            ->asJson()
            ->timeout($timeout)
            ->withOptions($options);
    }

    /**
     * @param array<string, mixed> $json
     */
    protected function extractAuthToken(array $json): string
    {
        $raw = $json['Body']['AuthResponse']['authToken'] ?? null;
        if (is_array($raw) && isset($raw[0]['_content']) && is_string($raw[0]['_content'])) {
            return trim($raw[0]['_content']);
        }
        if (is_array($raw) && isset($raw['_content']) && is_string($raw['_content'])) {
            return trim($raw['_content']);
        }
        if (is_string($raw)) {
            return trim($raw);
        }

        return '';
    }

    /**
     * @param array<string, mixed> $fault
     */
    protected function extractFaultMessage(array $fault, string $fallback): string
    {
        $text = $fault['Reason']['Text'] ?? null;
        $code = $fault['Detail']['Error']['Code'] ?? null;

        if (is_string($text) && trim($text) !== '') {
            return is_string($code) && trim($code) !== ''
                ? "{$text} ({$code})"
                : trim($text);
        }

        return $fallback;
    }

    protected function isAuthFaultMessage(string $message): bool
    {
        $upper = strtoupper($message);
        return str_contains($upper, 'AUTH_EXPIRED') || str_contains($upper, 'AUTH_REQUIRED');
    }

    protected function soapUrl(): string
    {
        return trim((string) config('services.zimbra.soap_url', ''));
    }

    protected function user(): string
    {
        return trim((string) config('services.zimbra.user', ''));
    }

    protected function password(): string
    {
        return (string) config('services.zimbra.password', '');
    }
}
