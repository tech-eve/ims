@echo off
setlocal
node "%~dp0node_modules\tailwindcss\lib\cli.js" -c "%~dp0tailwind.config.js" -i "%~dp0src\tailwind.css" -o "%~dp0tailwind.generated.css" --minify
exit /b %ERRORLEVEL%
