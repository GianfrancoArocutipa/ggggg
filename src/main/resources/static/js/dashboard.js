// Estado global
let currentTab = 'calendario';
let recordatoriosMostrados = new Set(); // Para evitar mostrar el mismo recordatorio múltiples veces
let fechaSemanaActual = null; // Para navegación de semanas
let fechaMesActual = null; // Para navegación de meses

// Inicializar cuando se carga la página
document.addEventListener('DOMContentLoaded', function() {
    // Cargar pestaña inicial
    loadTab('tareas');

    // Configurar eventos de tabs
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const tab = this.getAttribute('data-tab');
            switchTab(tab);
        });
    });

    // Configurar modal
    setupModal();

    // Configurar formulario de nueva tarea
    setupFormNuevaTarea();

    // Asegurar que el modal de detalles esté disponible
    if (!document.getElementById('modal-detalles-tarea')) {
        const modal = document.createElement('div');
        modal.id = 'modal-detalles-tarea';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <span class="close" onclick="cerrarModalDetalles()">&times;</span>
                <h2>Detalles de la Tarea</h2>
                <div id="detalles-tarea-content"></div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    // Solicitar permisos para notificaciones
    solicitarPermisosNotificacion();

    // Iniciar verificación de recordatorios cada minuto
    verificarRecordatorios();
    setInterval(verificarRecordatorios, 60000); // Verificar cada 60 segundos
});

// Cambiar de pestaña
function switchTab(tabName) {
    // Actualizar botones
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    
    // Cargar contenido
    loadTab(tabName);
}

// Cargar contenido de pestaña
function loadTab(tabName, fecha = null) {
    currentTab = tabName;
    const contentArea = document.getElementById('content-area');
    
    // Mostrar loading
    contentArea.innerHTML = '<div style="text-align: center; padding: 50px;"><h3>Cargando...</h3></div>';
    
    // Construir URL con parámetro de fecha si existe
    let url = `/dashboard/${tabName}`;
    if (fecha) {
        url += `?fecha=${fecha}`;
    }
    
    // Cargar contenido via AJAX
    fetch(url)
        .then(response => response.text())
        .then(html => {
            contentArea.innerHTML = html;
            // Extraer fecha actual de la página cargada si es semana o calendario
            if (tabName === 'semana' || tabName === 'calendario') {
                actualizarFechasActuales(html, tabName);
            }
        })
        .catch(error => {
            console.error('Error:', error);
            contentArea.innerHTML = '<div style="text-align: center; padding: 50px; color: red;"><h3>Error al cargar contenido</h3></div>';
        });
}

// Extraer y actualizar fechas actuales desde el HTML cargado
function actualizarFechasActuales(html, tabName) {
    // Buscar información de fecha en el HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    
    if (tabName === 'semana') {
        // Intentar extraer la fecha de la semana desde el texto
        const semanaInfo = doc.querySelector('.semana-info p');
        if (semanaInfo) {
            const texto = semanaInfo.textContent;
            const match = texto.match(/Semana del (\d{2}\/\d{2}\/\d{4})/);
            if (match) {
                const fechaStr = match[1].split('/').reverse().join('-');
                fechaSemanaActual = fechaStr;
            } else {
                // Si no se encuentra, usar la fecha actual
                const hoy = new Date();
                // Ajustar al lunes de la semana actual
                const diaSemana = hoy.getDay();
                const diff = hoy.getDate() - diaSemana + (diaSemana === 0 ? -6 : 1);
                const lunes = new Date(hoy.setDate(diff));
                fechaSemanaActual = lunes.toISOString().split('T')[0];
            }
        }
    } else if (tabName === 'calendario') {
        // Para el calendario, mantener la fecha actual o usar la del mes actual
        if (!fechaMesActual) {
            const hoy = new Date();
            fechaMesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`;
        }
    }
}

// Cambiar semana
function cambiarSemana(direccion) {
    if (!fechaSemanaActual) {
        fechaSemanaActual = new Date().toISOString().split('T')[0];
    }
    
    const fecha = new Date(fechaSemanaActual);
    fecha.setDate(fecha.getDate() + (direccion * 7));
    fechaSemanaActual = fecha.toISOString().split('T')[0];
    
    loadTab('semana', fechaSemanaActual);
}

// Cambiar mes
function cambiarMes(direccion) {
    if (!fechaMesActual) {
        const hoy = new Date();
        fechaMesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`;
    }
    
    const fecha = new Date(fechaMesActual);
    fecha.setMonth(fecha.getMonth() + direccion);
    fechaMesActual = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-01`;
    
    loadTab('calendario', fechaMesActual);
}

// Mostrar detalles de tarea en modal
function mostrarDetallesTarea(id) {
    // Asegurar que el modal existe, si no, crearlo
    let modal = document.getElementById('modal-detalles-tarea');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-detalles-tarea';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <span class="close" onclick="cerrarModalDetalles()">&times;</span>
                <h2>Detalles de la Tarea</h2>
                <div id="detalles-tarea-content"></div>
            </div>
        `;
        document.body.appendChild(modal);
    }
    
    const content = document.getElementById('detalles-tarea-content');
    content.innerHTML = '<p>Cargando...</p>';
    modal.style.display = 'block';
    
    fetch(`/api/tareas/${id}`)
        .then(response => {
            if (!response.ok) {
                throw new Error('No se pudo obtener la tarea');
            }
            return response.json();
        })
        .then(data => {
            if (data.success && data.tarea) {
                const tarea = data.tarea;
                const fecha = tarea.fecha ? (tarea.fecha.split('T')[0] || tarea.fecha) : 'Sin fecha';
                const horaFin = tarea.horaFin ? (typeof tarea.horaFin === 'string' ? tarea.horaFin : 
                    `${String(tarea.horaFin.hour || tarea.horaFin.hours || 0).padStart(2, '0')}:${String(tarea.horaFin.minute || tarea.horaFin.minutes || 0).padStart(2, '0')}`) : 'Sin hora';
                const categoriaNombre = tarea.categoria ? (tarea.categoria.nombre || 'Sin categoría') : 'Sin categoría';
                
                content.innerHTML = `
                    <div class="detalle-tarea">
                        <div class="form-group">
                            <label><strong>Título:</strong></label>
                            <p>${escapeHtml(tarea.titulo || 'Sin título')}</p>
                        </div>
                        <div class="form-group">
                            <label><strong>Descripción:</strong></label>
                            <p>${escapeHtml(tarea.descripcion || 'Sin descripción')}</p>
                        </div>
                        <div class="form-group">
                            <label><strong>Categoría:</strong></label>
                            <p>${escapeHtml(categoriaNombre)}</p>
                        </div>
                        <div class="form-group">
                            <label><strong>Fecha:</strong></label>
                            <p>${fecha}</p>
                        </div>
                        <div class="form-group">
                            <label><strong>Hora:</strong></label>
                            <p>${horaFin}</p>
                        </div>
                        <div class="form-group">
                            <label><strong>Prioridad:</strong></label>
                            <span class="badge priority-${(tarea.prioridad || '').toLowerCase()}">${tarea.prioridad || 'Sin prioridad'}</span>
                        </div>
                        <div class="form-group">
                            <label><strong>Estado:</strong></label>
                            <p>${tarea.estado || 'Pendiente'}</p>
                        </div>
                        <div class="form-actions" style="margin-top: 20px;">
                            <button class="btn btn-sm btn-success" onclick="completarTarea(${tarea.id}); cerrarModalDetalles();">
                                ✓ Completar
                            </button>
                            <button class="btn btn-sm btn-danger" onclick="eliminarTarea(${tarea.id}); cerrarModalDetalles();">
                                Eliminar
                            </button>
                        </div>
                    </div>
                `;
            } else {
                content.innerHTML = '<p>No se pudieron cargar los detalles de la tarea.</p>';
            }
        })
        .catch(error => {
            console.error('Error:', error);
            content.innerHTML = `<p>Error al cargar los detalles de la tarea: ${error.message}</p>`;
        });
}

// Función auxiliar para escapar HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Cerrar modal de detalles
function cerrarModalDetalles() {
    const modal = document.getElementById('modal-detalles-tarea');
    if (modal) {
        modal.style.display = 'none';
    }
}


// Configurar modal
function setupModal() {
    const modal = document.getElementById('modal-nueva-tarea');
    const closeBtn = modal.querySelector('.close');
    
    closeBtn.onclick = function() {
        cerrarModal();
    };
    
    window.onclick = function(event) {
        if (event.target == modal) {
            cerrarModal();
        }
    };
    
    // Configurar modal de detalles
    const modalDetalles = document.getElementById('modal-detalles-tarea');
    if (modalDetalles) {
        const closeBtnDetalles = modalDetalles.querySelector('.close');
        if (closeBtnDetalles) {
            closeBtnDetalles.onclick = function() {
                cerrarModalDetalles();
            };
        }
    }
    
    // Manejar clics fuera de los modales
    window.onclick = function(event) {
        if (event.target == modal) {
            cerrarModal();
        }
        const modalDetalles = document.getElementById('modal-detalles-tarea');
        if (modalDetalles && event.target == modalDetalles) {
            cerrarModalDetalles();
        }
    };
}

// Abrir modal
function abrirModalNuevaTarea() {
    document.getElementById('modal-nueva-tarea').style.display = 'block';
}

// Cerrar modal
function cerrarModal() {
    document.getElementById('modal-nueva-tarea').style.display = 'none';
    document.getElementById('form-nueva-tarea').reset();
}

// Configurar formulario de nueva tarea
function setupFormNuevaTarea() {
    const form = document.getElementById('form-nueva-tarea');
    
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const formData = {
            titulo: document.getElementById('titulo').value,
            descripcion: document.getElementById('descripcion').value,
            categoriaId: document.getElementById('categoriaId').value,
            fecha: document.getElementById('fecha').value,
            horaFin: document.getElementById('horaFin').value,
            prioridad: document.getElementById('prioridad').value
        };
        
        fetch('/api/tareas', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Tarea creada exitosamente');
                cerrarModal();
                loadTab(currentTab); // Recargar pestaña actual
            } else {
                alert('Error: ' + data.message);
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Error al crear tarea');
        });
    });
}

// Completar tarea
function completarTarea(id) {
    if (!confirm('¿Desea marcar esta tarea como completada?')) {
        return;
    }
    
    fetch(`/api/tareas/${id}/completar`, {
        method: 'PUT'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert('Tarea completada');
            loadTab(currentTab);
        } else {
            alert('Error: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Error al completar tarea');
    });
}

// Eliminar tarea
function eliminarTarea(id) {
    if (!confirm('¿Está seguro que desea eliminar esta tarea?')) {
        return;
    }
    
    fetch(`/api/tareas/${id}`, {
        method: 'DELETE'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert('Tarea eliminada');
            loadTab(currentTab);
        } else {
            alert('Error: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Error al eliminar tarea');
    });
}

// Activar recordatorio
function activarRecordatorio(id) {
    const hora = prompt('Ingrese la hora del recordatorio (HH:mm):');
    
    if (!hora) return;
    
    fetch(`/api/tareas/${id}/recordatorio`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ hora: hora })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert('Recordatorio activado');
            loadTab(currentTab);
        } else {
            alert('Error: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Error al activar recordatorio');
    });
}

// Desactivar recordatorio
function desactivarRecordatorio(id) {
    if (!confirm('¿Desea desactivar el recordatorio?')) {
        return;
    }

    fetch(`/api/tareas/${id}/recordatorio`, {
        method: 'DELETE'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            alert('Recordatorio desactivado');
            loadTab(currentTab);
        } else {
            alert('Error: ' + data.message);
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Error al desactivar recordatorio');
    });
}

// ==================== SISTEMA DE NOTIFICACIONES ====================

// Solicitar permisos para notificaciones del navegador
function solicitarPermisosNotificacion() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}

// Verificar recordatorios activos
function verificarRecordatorios() {
    fetch('/api/tareas/recordatorios-activos')
        .then(response => response.json())
        .then(data => {
            if (data.success && data.tareas) {
                const ahora = new Date();
                const horaActual = ahora.getHours().toString().padStart(2, '0') + ':' +
                                  ahora.getMinutes().toString().padStart(2, '0');
                const fechaActual = ahora.toISOString().split('T')[0];

                data.tareas.forEach(tarea => {
                    // Normalizar la hora del recordatorio
                    let horaRecordatorio = null;
                    
                    if (tarea.horaRecordatorio) {
                        // Si viene como objeto con propiedades
                        if (typeof tarea.horaRecordatorio === 'object') {
                            const hora = tarea.horaRecordatorio;
                            horaRecordatorio = String(hora.hour || hora.hours || 0).padStart(2, '0') + ':' +
                                             String(hora.minute || hora.minutes || 0).padStart(2, '0');
                        } 
                        // Si viene como string
                        else if (typeof tarea.horaRecordatorio === 'string') {
                            // Extraer solo HH:mm si viene con más información
                            const match = tarea.horaRecordatorio.match(/(\d{2}):(\d{2})/);
                            if (match) {
                                horaRecordatorio = match[0];
                            } else {
                                horaRecordatorio = tarea.horaRecordatorio;
                            }
                        }
                    }

                    // Verificar si la hora coincide y la fecha es hoy
                    const fechaTarea = tarea.fecha ? (tarea.fecha.split('T')[0] || tarea.fecha) : null;
                    const esHoy = !fechaTarea || fechaTarea === fechaActual;
                    
                    if (horaRecordatorio && horaRecordatorio === horaActual && esHoy) {
                        const claveRecordatorio = `${tarea.id}-${fechaActual}-${horaActual}`;

                        // Solo mostrar si no se ha mostrado ya hoy
                        if (!recordatoriosMostrados.has(claveRecordatorio)) {
                            mostrarNotificacion(tarea);
                            recordatoriosMostrados.add(claveRecordatorio);
                        }
                    }
                });
            }
        })
        .catch(error => {
            console.error('Error al verificar recordatorios:', error);
        });
}

// Mostrar notificación
function mostrarNotificacion(tarea) {
    // Reproducir sonido
    reproducirSonidoNotificacion();

    // Mostrar notificación visual en pantalla
    mostrarAlertaVisual(tarea);

    // Mostrar notificación del navegador si está permitido
    if ('Notification' in window && Notification.permission === 'granted') {
        const notification = new Notification('Recordatorio de Tarea', {
            body: `${tarea.titulo}\n${tarea.descripcion}\nHora: ${tarea.horaFin || 'Sin hora especificada'}`,
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            tag: `tarea-${tarea.id}`,
            requireInteraction: true
        });

        notification.onclick = function() {
            window.focus();
            notification.close();
        };
    }
}

// Reproducir sonido de notificación
function reproducirSonidoNotificacion() {
    // Crear un tono simple usando Web Audio API
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 800; // Frecuencia en Hz
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);

    // Segundo beep
    setTimeout(() => {
        const oscillator2 = audioContext.createOscillator();
        const gainNode2 = audioContext.createGain();

        oscillator2.connect(gainNode2);
        gainNode2.connect(audioContext.destination);

        oscillator2.frequency.value = 1000;
        oscillator2.type = 'sine';

        gainNode2.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode2.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

        oscillator2.start(audioContext.currentTime);
        oscillator2.stop(audioContext.currentTime + 0.5);
    }, 600);
}

// Mostrar alerta visual en la página
function mostrarAlertaVisual(tarea) {
    // Crear elemento de notificación
    const notificacion = document.createElement('div');
    notificacion.className = 'notificacion-tarea';
    notificacion.innerHTML = `
        <div class="notificacion-header">
            <strong>Recordatorio de Tarea</strong>
            <button class="notificacion-close" onclick="this.parentElement.parentElement.remove()">×</button>
        </div>
        <div class="notificacion-body">
            <h4>${tarea.titulo}</h4>
            <p>${tarea.descripcion}</p>
            <p><strong>Fecha:</strong> ${tarea.fecha}</p>
            <p><strong>Hora:</strong> ${tarea.horaFin || 'Sin hora especificada'}</p>
            <span class="badge priority-${tarea.prioridad.toLowerCase()}">${tarea.prioridad}</span>
        </div>
    `;

    // Agregar al body
    document.body.appendChild(notificacion);

    // Animar entrada
    setTimeout(() => {
        notificacion.classList.add('show');
    }, 10);

    // Auto-eliminar después de 10 segundos
    setTimeout(() => {
        notificacion.classList.remove('show');
        setTimeout(() => {
            notificacion.remove();
        }, 300);
    }, 10000);
}
