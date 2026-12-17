<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'gio' => [
        'portal_url' => env('GIO_PORTAL_URL', 'https://subtsi.obras.rj.gov.br'),
        'api_url' => env('GIO_API_URL', 'https://subtsi.obras.rj.gov.br/api'),
        'api_timeout' => env('GIO_API_TIMEOUT', 3),
        'access_simulation' => filter_var(env('GIO_ACCESS_SIMULATION', false), FILTER_VALIDATE_BOOLEAN),
        'test_company' => [
            'enabled' => filter_var(env('GIO_TEST_COMPANY_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
            'id' => (int) env('GIO_TEST_COMPANY_ID', 990001),
            'cnpj' => preg_replace('/\D+/', '', (string) env('GIO_TEST_COMPANY_CNPJ', '')) ?: null,
            'email' => mb_strtolower(trim((string) env('GIO_TEST_COMPANY_EMAIL', ''))) ?: null,
            'redirect_email' => mb_strtolower(trim((string) env('GIO_TEST_COMPANY_REDIRECT_EMAIL', ''))) ?: null,
            'name' => trim((string) env('GIO_TEST_COMPANY_NAME', 'EMPRESA TESTE HOMOLOGACAO LTDA')),
        ],
    ],

    'zimbra' => [
        'soap_url' => env('ZIMBRA_SOAP_URL', ''),
        'user' => env('ZIMBRA_USER', env('MAIL_FROM_ADDRESS', 'giosuporte@obras.rj.gov.br')),
        'password' => env('ZIMBRA_PASSWORD', ''),
        'ca_bundle' => env('ZIMBRA_CA_BUNDLE', ''),
        'timeout' => (int) env('ZIMBRA_TIMEOUT', 30),
        'token_ttl_seconds' => (int) env('ZIMBRA_TOKEN_TTL_SECONDS', 1800),
        'app_login_url' => env('APP_LOGIN_URL', rtrim((string) env('APP_URL', 'http://localhost:5174'), '/') . '/login'),
    ],

];
