# Conexión en Vivo a Google Sheets — Maquinaria CECASA

Guía paso a paso para conectar **Maquinaria CECASA** con su Google Sheet productivo (compatible 1:1 con AppSheet) usando Google Apps Script, iniciando de forma segura en **Modo Solo Lectura**.

---

## 1. Pestañas del Google Sheet

El backend (`apps-script/Code.gs`) opera únicamente sobre las **8 pestañas productivas** y el catálogo de usuarios:

1. `Unidades`
2. `Choferes`
3. `Bidones`
4. `Seguros`
5. `Registros_Combustible`
6. `Registros_Bidones`
7. `Registros_Gastos`
8. `Registros_Mantenimiento`
9. `CAT_USUARIOS` *(opcional al inicio; si no existe, `getAll` devuelve al usuario semilla `Ing. Felipe Rivera` / PIN `1234` en memoria)*

> **Protección de fórmulas:** `Code.gs` tiene bloqueado cualquier acceso de lectura o escritura a `Registros`, `Dashboard`, `Reportes` y `Reportes_Epeciales`. Además, antes de actualizar cualquier celda en `update`, inspecciona `getFormulas()` y **jamás** sobrescribe una celda con fórmula.

---

## 2. Desplegar el Web App en Google Apps Script

1. Abre el Google Sheet real de **Maquinaria CECASA**.
2. Ve al menú **Extensiones → Apps Script**.
3. Reemplaza el contenido de `Code.gs` con el código completo de [`apps-script/Code.gs`](apps-script/Code.gs).
4. Guarda el proyecto (`Ctrl+S`).
5. Configura el token secreto en **Configuración del proyecto (engrane) → Propiedades del script → Agregar propiedad de secuencia de comandos**:
   - **Propiedad:** `API_TOKEN`
   - **Valor:** genera un token largo aleatorio (por ejemplo, 32+ caracteres).
6. Haz clic en **Implementar → Nueva implementación**:
   - **Tipo:** `Aplicación web`
   - **Ejecutar como:** `Yo` (el propietario del libro)
   - **Quién tiene acceso:** `Cualquier usuario` *(el endpoint exige `API_TOKEN` válido en cada petición)*
7. Autoriza los permisos solicitados y copia la **URL de la aplicación web** (termina en `/exec`).

---

## 3. Verificar conexión antes de activar escritura

Prueba en tu navegador o terminal la lectura (`GET`):

```text
https://script.google.com/macros/s/TU_DEPLOYMENT_ID/exec?action=getAll&token=TU_API_TOKEN
```

Debe responder un JSON con `"ok": true` y las 9 colecciones (`unidades`, `choferes`, `bidones`, `seguros`, `registrosCombustible`, `registrosBidones`, `registrosGastos`, `registrosMantenimiento`, `usuarios`).

---

## 4. Configurar variables de entorno (Local y Vercel)

### En desarrollo local (`.env.local`)
Crea `.env.local` en la raíz del proyecto (nunca subas este archivo a Git):

```env
VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/TU_DEPLOYMENT_ID/exec
VITE_API_TOKEN=TU_API_TOKEN
VITE_SHEETS_READ_ONLY=true
```

### En Vercel (Production / Preview)
En **Project Settings → Environment Variables**, agrega las mismas 3 variables:
- `VITE_APPS_SCRIPT_URL`
- `VITE_API_TOKEN`
- `VITE_SHEETS_READ_ONLY` = `true`

> Si `VITE_APPS_SCRIPT_URL` o `VITE_API_TOKEN` están vacías, la aplicación entra automáticamente en **Modo local (demo)** usando `LocalStorageRepository`.

---

## 5. Crear `CAT_USUARIOS` en el Google Sheet (Opcional)

Cuando quieras persistir usuarios y PINs directamente en el libro, ejecuta una petición `POST` con `Content-Type: text/plain;charset=utf-8`:

```json
{
  "token": "TU_API_TOKEN",
  "action": "ensureUsersSheet"
}
```

Esto creará la pestaña `CAT_USUARIOS` con el esquema homologado Ecosistema CECASA v1.3.0 (`ID_USUARIO`, `NOMBRE_COMPLETO`, `EMAIL`, `ROL`, `ACTIVO`, `PIN_ACCESO`, `AREA`, `ES_JEFE_AREA`) y la fila inicial de `Ing. Felipe Rivera`.

---

## 6. Habilitar escritura en vivo

Una vez validados los datos mostrados en pantalla en modo Solo lectura:
1. Cambia `VITE_SHEETS_READ_ONLY=false` en `.env.local` (y en Vercel).
2. Redespliega o reinicia `npm run dev`.
3. El indicador en el menú lateral cambiará a **Google Sheets · En línea** y se habilitarán altas, ediciones y bajas con actualización optimista en UI y rollback automático en caso de error.
