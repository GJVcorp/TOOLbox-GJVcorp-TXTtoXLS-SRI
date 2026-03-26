let datosProcesados = [];
let identificacionContribuyente = null;

function limpiarIdentificacion(id) {
    return String(id || '').trim().replace(/\D/g, '');
}

function extraerCedulaCompatible(id) {
    const limpio = limpiarIdentificacion(id);

    if (limpio.length === 10) return limpio;
    if (limpio.length === 13 && limpio.endsWith('001')) return limpio.slice(0, 10);

    return limpio;
}

function esMismoContribuyente(idA, idB) {
    return extraerCedulaCompatible(idA) === extraerCedulaCompatible(idB);
}

function mostrarStats() {
    const statsEl = document.getElementById('stats');
    if (statsEl) statsEl.classList.add('visible');
}

function ocultarStats() {
    const statsEl = document.getElementById('stats');
    if (statsEl) statsEl.classList.remove('visible');
}

function actualizarStats(total, unicos, duplicados) {
    const totalEl = document.getElementById('totalRegistros');
    const unicosEl = document.getElementById('registrosUnicos');
    const duplicadosEl = document.getElementById('duplicadosEliminados');

    if (totalEl) totalEl.textContent = total;
    if (unicosEl) unicosEl.textContent = unicos;
    if (duplicadosEl) duplicadosEl.textContent = duplicados;
}

function procesarArchivos() {
    const input = document.getElementById('fileInput');
    const archivos = input.files;

    if (archivos.length === 0) {
        alert('Por favor, selecciona archivos TXT.');
        return;
    }

    datosProcesados = [];
    identificacionContribuyente = null;
    actualizarStats(0, 0, 0);
    ocultarStats();

    let archivosLeidos = 0;
    let primerArchivo = true;
    let hayErrorContribuyente = false;

    Array.from(archivos).forEach((archivo) => {
        const reader = new FileReader();
        reader.onload = function (e) {
            if (hayErrorContribuyente) return;

            const esValido = procesarTexto(e.target.result, primerArchivo);
            if (!esValido) {
                hayErrorContribuyente = true;
                datosProcesados = [];
                actualizarStats(0, 0, 0);
                ocultarStats();
                document.getElementById('mensaje').innerText = '';
                alert(`Error: Los archivos contienen diferentes contribuyentes. Archivo: ${archivo.name}`);
                return;
            }

            primerArchivo = false;
            archivosLeidos++;

            if (archivosLeidos === archivos.length) {
                datosProcesados.sort((a, b) => extraerMes(a.Fecha_Emision) - extraerMes(b.Fecha_Emision));
                generarExcel();
            }
        };
        reader.readAsText(archivo);
    });
}

function procesarTexto(texto, esPrimerArchivo) {
    const lineas = texto.split('\n');
    lineas.shift();

    for (const linea of lineas) {
        if (linea.trim() === '') continue;

        const campos = linea.split('\t');
        const registro = {
            RUC_Emisor: campos[0],
            Razon_Social: campos[1],
            Tipo_Comprobante: campos[2],
            Serie_Comprobante: campos[3],
            Clave_Acceso: campos[4],
            Fecha_Autorizacion: campos[5],
            Fecha_Emision: campos[6],
            Identificacion_Receptor: campos[7],
            Valor_Sin_Impuestos: parseFloat(campos[8]) || 0,
            IVA: parseFloat(campos[9]) || 0,
            Importe_Total: parseFloat(campos[10]) || 0
        };

        const identificacionActual = limpiarIdentificacion(registro.Identificacion_Receptor);

        if (esPrimerArchivo) {
            identificacionContribuyente = identificacionActual;
            esPrimerArchivo = false;
        } else if (!esMismoContribuyente(identificacionActual, identificacionContribuyente)) {
            return false;
        }

        datosProcesados.push(registro);
    }

    return true;
}

function extraerMes(fecha) {
    const partes = fecha.split('/');
    return partes.length === 3 ? parseInt(partes[1], 10) : 0;
}

function generarExcel() {
    if (datosProcesados.length === 0) {
        alert('No hay datos válidos para exportar.');
        return;
    }

    const datosUnicos = eliminarDuplicados(datosProcesados);
    const totalRegistros = datosProcesados.length;
    const registrosUnicos = datosUnicos.length;
    const duplicadosEliminados = totalRegistros - registrosUnicos;

    const ws = XLSX.utils.json_to_sheet(datosUnicos, {
        header: [
            'RUC_Emisor', 'Razon_Social', 'Tipo_Comprobante', 'Serie_Comprobante',
            'Clave_Acceso', 'Fecha_Autorizacion', 'Fecha_Emision', 'Identificacion_Receptor',
            'Valor_Sin_Impuestos', 'IVA', 'Importe_Total'
        ]
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DETALLE COMPRAS');
    XLSX.writeFile(wb, 'Reporte_Compras.xlsx');

    actualizarStats(totalRegistros, registrosUnicos, duplicadosEliminados);
    mostrarStats();

    let mensaje = 'Archivo Excel generado con éxito!';
    if (duplicadosEliminados > 0) {
        mensaje += `\n\nRegistros procesados: ${totalRegistros}\nRegistros únicos: ${registrosUnicos}\nDuplicados eliminados: ${duplicadosEliminados}`;
    }

    document.getElementById('mensaje').innerText = mensaje;
}

function eliminarDuplicados(datos) {
    const registrosUnicos = [];
    const registrosVistos = new Set();

    datos.forEach((registro) => {
        const clave = `${registro.RUC_Emisor}|${registro.Razon_Social}|${registro.Tipo_Comprobante}|${registro.Serie_Comprobante}|${registro.Clave_Acceso}|${registro.Fecha_Autorizacion}|${registro.Fecha_Emision}|${registro.Identificacion_Receptor}|${registro.Valor_Sin_Impuestos}|${registro.IVA}|${registro.Importe_Total}`;

        if (!registrosVistos.has(clave)) {
            registrosVistos.add(clave);
            registrosUnicos.push(registro);
        }
    });

    return registrosUnicos;
}
