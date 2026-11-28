// ============================================================
// config.js — ÚNICO LUGAR PARA CAMBIAR LA DIRECCIÓN DE LA API
// Todas las pantallas hablan con el API Gateway de AWS, nunca
// directo con el servidor del backend.
// Para probar en local, cambie esta línea por:
//   const API_BASE = "http://127.0.0.1:8000/api";
// ============================================================
const API_BASE = "https://k2ptwpi738.execute-api.us-east-1.amazonaws.com/api";

// Nombre que aparece en el pie de página de todas las pantallas.
const ALUMNO_NOMBRE = "Genesis Quezada Sanzana";
