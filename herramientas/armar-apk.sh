# Arma el APK de prueba en este PC. Usa Java y Android de C:\Proyectos\red-campo-ciudad\herramientas-android y una copia en C:\rc (Windows no acepta rutas largas).
# Con servidor: EXPO_PUBLIC_SERVIDOR=https://... bash herramientas/armar-apk.sh
# Si cambia app.json (permisos, iconos, nombre), borrar antes C:\rc\android.
# Solo 4 núcleos y prioridad baja: sin esto el PC llegó a 100 grados. Lo heredan todos los programas que abre.
powershell -NoProfile -Command "\$p = Get-Process -Id $(cat /proc/$$/winpid); \$p.ProcessorAffinity = 15; \$p.PriorityClass = 'BelowNormal'" || exit 1
export MSYS_NO_PATHCONV=1
robocopy 'C:\Proyectos\red-campo-ciudad\app' 'C:\rc' /E /XD .git .expo .cxx 'C:\Proyectos\red-campo-ciudad\app\android' /NFL /NDL /NJH /NP | tail -8
unset MSYS_NO_PATHCONV
export JAVA_HOME="C:/Proyectos/red-campo-ciudad/herramientas-android/jdk/jdk-17.0.21.1+2" ANDROID_HOME=C:/Proyectos/red-campo-ciudad/herramientas-android/sdk GRADLE_USER_HOME=C:/Proyectos/red-campo-ciudad/herramientas-android/gradle EXPO_NO_TELEMETRY=1 NODE_ENV=production
cd /c/rc && { [ -d android ] || CI=1 npx expo prebuild --platform android --no-install | tail -2; }
: > /c/rc/armado.log; cd android && ./gradlew.bat assembleRelease --init-script C:/Proyectos/red-campo-ciudad/herramientas-android/rutas-cortas.gradle --no-daemon --max-workers=2 -PreactNativeArchitectures=arm64-v8a,armeabi-v7a > /c/rc/armado.log 2>&1; R=$?
grep -nE "went wrong|error:|FAILED|^e: " -A6 /c/rc/armado.log | cut -c1-600 | head -50; tail -4 /c/rc/armado.log; ls -la app/build/outputs/apk/release
[ $R = 0 ] && cp app/build/outputs/apk/release/app-release.apk /c/Proyectos/red-campo-ciudad/instalador/red-campo-ciudad-prueba.apk; exit $R
