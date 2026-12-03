<!DOCTYPE html>
<html lang="pt-BR" class="h-full">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>GIO Empresas | Portal de Atendimento — SEIOP</title>
    <link rel="icon" type="image/svg+xml" href="/assets/O-EMPRESAS.svg">

    <!-- Mesma chave de tema do GIO (sidebar-dark-mode) para evitar flash branco no carregamento -->
    <script>
        (function () {
            try {
                const salvo = localStorage.getItem('sidebar-dark-mode');
                const prefereEscuro = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                const escuro = salvo !== null ? salvo === 'true' : prefereEscuro;
                if (escuro) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.style.colorScheme = 'dark';
                }
            } catch (e) {}
        })();
    </script>

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/main.tsx'])
</head>
<body class="h-full antialiased selection:bg-[#005a92]/20 selection:text-[#005a92] dark:selection:bg-sky-500/30 dark:selection:text-sky-200">
    <div id="root" class="h-full"></div>
</body>
</html>
