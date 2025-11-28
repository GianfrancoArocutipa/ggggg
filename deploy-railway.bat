@echo off
echo ========================================
echo   OptiPlan - Deploy to Railway
echo ========================================
echo.

echo [1/4] Inicializando Git...
git init
echo.

echo [2/4] Agregando archivos...
git add .
echo.

echo [3/4] Creando commit...
git commit -m "Deploy to Railway"
echo.

echo [4/4] Instrucciones:
echo.
echo 1. Crea un repositorio en GitHub: https://github.com/new
echo 2. Ejecuta estos comandos (reemplaza TU-USUARIO):
echo.
echo    git remote add origin https://github.com/TU-USUARIO/optiplan.git
echo    git branch -M main
echo    git push -u origin main
echo.
echo 3. Ve a https://railway.app
echo 4. Click en "Start a New Project" - "Deploy from GitHub repo"
echo 5. Selecciona tu repositorio
echo 6. Agrega MySQL: Click en "+ New" - "Database" - "Add MySQL"
echo 7. Configura variables de entorno en tu servicio web
echo.
echo ¡Listo! Railway te dara una URL publica.
echo.

pause
