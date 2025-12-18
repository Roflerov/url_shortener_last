// Глобальные переменные
let currentEditId = null;
const API_BASE_URL = window.location.origin;

// DOM элементы
const createBtn = document.getElementById('createBtn');
const originalUrlInput = document.getElementById('originalUrl');
const linkTitleInput = document.getElementById('linkTitle');
const resultContainer = document.getElementById('result');
const linksList = document.getElementById('linksList');
const loading = document.getElementById('loading');
const editModal = document.getElementById('editModal');
const editTitleInput = document.getElementById('editTitle');
const saveEditBtn = document.getElementById('saveEditBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const closeModal = document.querySelector('.close');

// Вспомогательные функции
function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function showNotification(message, type = 'success') {
    // Создаем уведомление
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i>
        <span>${message}</span>
    `;

    // Стили для уведомления
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#2ecc71' : '#e74c3c'};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        gap: 10px;
        z-index: 9999;
        animation: slideIn 0.3s ease;
    `;

    document.body.appendChild(notification);

    // Удаляем уведомление через 3 секунды
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Анимации для уведомлений
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// 1. СОЗДАНИЕ ССЫЛКИ
createBtn.addEventListener('click', async () => {
    const originalUrl = originalUrlInput.value.trim();
    const title = linkTitleInput.value.trim();

    if (!originalUrl) {
        showNotification('Пожалуйста, введите URL', 'error');
        return;
    }

    // Добавляем протокол если его нет
    let urlToShorten = originalUrl;
    if (!urlToShorten.startsWith('http://') && !urlToShorten.startsWith('https://')) {
        urlToShorten = 'https://' + urlToShorten;
    }

    // Валидация URL
    try {
        new URL(urlToShorten);
    } catch (error) {
        showNotification('Введите корректный URL', 'error');
        return;
    }

    createBtn.disabled = true;
    createBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Создание...';

    try {
        const response = await fetch(`${API_BASE_URL}/api/create`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                url: urlToShorten,
                title: title || 'Без названия'
            })
        });

        const data = await response.json();

        if (response.ok) {
            // ИСПРАВЛЕНО: используем data.url вместо data.original_url
            resultContainer.innerHTML = `
                <div class="success-message">
                    <h3><i class="fas fa-check-circle" style="color: #2ecc71;"></i> Ссылка создана!</h3>
                    <div class="link-info">
                        <p><strong>Оригинальная ссылка:</strong><br>${data.url}</p>
                        <p><strong>Короткая ссылка:</strong></p>
                        <div class="short-link-display">
                            <input type="text" value="${data.short_url}" readonly id="shortUrlInput">
                            <button class="btn btn-success copy-btn" data-url="${data.short_url}">
                                <i class="fas fa-copy"></i> Копировать
                            </button>
                        </div>
                        <p><small><i class="fas fa-info-circle"></i> ID: ${data.id} | Кликов: ${data.click_count}</small></p>
                    </div>
                </div>
            `;
            resultContainer.classList.add('show');

            // Копирование по клику
            document.querySelectorAll('.copy-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const url = btn.getAttribute('data-url');
                    navigator.clipboard.writeText(url).then(() => {
                        const originalHTML = btn.innerHTML;
                        btn.innerHTML = '<i class="fas fa-check"></i> Скопировано!';
                        btn.style.background = '#27ae60';

                        setTimeout(() => {
                            btn.innerHTML = originalHTML;
                            btn.style.background = '';
                        }, 2000);
                    });
                });
            });

            // Очищаем поля
            originalUrlInput.value = '';
            linkTitleInput.value = '';

            // Показываем уведомление
            showNotification('Ссылка успешно создана!');

            // Обновляем список ссылок
            await loadLinks();
        } else {
            showNotification(`Ошибка: ${data.detail || data.error}`, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Произошла ошибка при создании ссылки', 'error');
    } finally {
        createBtn.disabled = false;
        createBtn.innerHTML = '<i class="fas fa-magic"></i> Создать короткую ссылку';
    }
});

// 2. ЗАГРУЗКА ИСТОРИИ ССЫЛОК
async function loadLinks() {
    loading.style.display = 'block';
    linksList.innerHTML = '';

    try {
        const response = await fetch(`${API_BASE_URL}/api/links`);

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const links = await response.json();

        if (links.length === 0) {
            linksList.innerHTML = `
                <div class="empty-state" style="text-align: center; padding: 40px; color: #7f8c8d;">
                    <i class="fas fa-link fa-3x" style="color: #bdc3c7; margin-bottom: 20px;"></i>
                    <h3 style="margin-bottom: 10px;">Ссылок пока нет</h3>
                    <p>Создайте свою первую короткую ссылку!</p>
                </div>
            `;
        } else {
            links.forEach(link => {
                // ИСПРАВЛЕНО: используем link.url вместо link.original_url
                const linkElement = document.createElement('div');
                linkElement.className = 'link-item';
                linkElement.innerHTML = `
                    <div class="link-header">
                        <div class="link-title">
                            <i class="fas fa-link" style="color: #3498db;"></i>
                            ${link.title || 'Без названия'}
                        </div>
                        <div class="link-actions">
                            <button class="btn btn-secondary edit-btn" data-id="${link.id}" title="Редактировать">
                                <i class="fas fa-edit"></i> Изменить
                            </button>
                            <button class="btn btn-danger delete-btn" data-id="${link.id}" title="Удалить">
                                <i class="fas fa-trash"></i> Удалить
                            </button>
                        </div>
                    </div>
                    <div class="link-urls">
                        <div class="original-url">
                            <strong>Оригинальная:</strong><br>
                            ${link.url || link.original_url}
                        </div>
                        <div class="short-url">
                            <strong>Короткая:</strong><br>
                            <a href="${link.short_url}" target="_blank" title="Перейти по ссылке">
                                ${link.short_url}
                            </a>
                            <button class="btn btn-success copy-btn-small" data-url="${link.short_url}" title="Копировать">
                                <i class="fas fa-copy"></i>
                            </button>
                            <button class="btn btn-info stats-btn" data-id="${link.id}" title="Статистика кликов">
                                <i class="fas fa-chart-bar"></i>
                            </button>
                        </div>
                    </div>
                    <div class="link-meta">
                        <div>
                            <i class="fas fa-calendar"></i>
                            Создано: ${formatDateTime(link.created_at)}
                        </div>
                        <div class="click-count">
                            <i class="fas fa-mouse-pointer"></i>
                            Кликов: <span style="font-weight: 600;">${link.click_count}</span>
                        </div>
                        <div>
                            <i class="fas fa-hashtag"></i>
                            ID: ${link.id}
                        </div>
                    </div>
                `;
                linksList.appendChild(linkElement);
            });

            // Добавляем обработчики событий
            document.querySelectorAll('.edit-btn').forEach(btn => {
                btn.addEventListener('click', () => openEditModal(btn.getAttribute('data-id')));
            });

            document.querySelectorAll('.delete-btn').forEach(btn => {
                btn.addEventListener('click', () => deleteLink(btn.getAttribute('data-id')));
            });

            document.querySelectorAll('.copy-btn-small').forEach(btn => {
                btn.addEventListener('click', () => {
                    const url = btn.getAttribute('data-url');
                    navigator.clipboard.writeText(url).then(() => {
                        const originalHTML = btn.innerHTML;
                        btn.innerHTML = '<i class="fas fa-check"></i>';
                        btn.style.background = '#27ae60';

                        setTimeout(() => {
                            btn.innerHTML = originalHTML;
                            btn.style.background = '';
                        }, 2000);
                    });
                });
            });

            document.querySelectorAll('.stats-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const linkId = btn.getAttribute('data-id');
                    showNotification(`Статистика по ссылке ID: ${linkId}`, 'info');
                });
            });
        }
    } catch (error) {
        console.error('Error loading links:', error);
        linksList.innerHTML = `
            <div class="error-state" style="text-align: center; padding: 40px; color: #e74c3c;">
                <i class="fas fa-exclamation-triangle fa-3x" style="margin-bottom: 20px;"></i>
                <h3 style="margin-bottom: 10px;">Ошибка загрузки</h3>
                <p>Не удалось загрузить список ссылок</p>
                <button class="btn btn-primary" onclick="loadLinks()" style="margin-top: 20px;">
                    <i class="fas fa-redo"></i> Попробовать снова
                </button>
            </div>
        `;
    } finally {
        loading.style.display = 'none';
    }
}

// 3. ОТКРЫТИЕ МОДАЛЬНОГО ОКНА РЕДАКТИРОВАНИЯ
async function openEditModal(linkId) {
    currentEditId = linkId;

    try {
        const response = await fetch(`${API_BASE_URL}/api/links`);

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const links = await response.json();
        const link = links.find(l => l.id == linkId);

        if (link) {
            editTitleInput.value = link.title || '';
            editModal.style.display = 'flex';
            editTitleInput.focus();
        } else {
            showNotification('Ссылка не найдена', 'error');
        }
    } catch (error) {
        console.error('Error loading link:', error);
        showNotification('Ошибка загрузки данных', 'error');
    }
}

// 4. СОХРАНЕНИЕ РЕДАКТИРОВАНИЯ
saveEditBtn.addEventListener('click', async () => {
    const newTitle = editTitleInput.value.trim();

    if (!newTitle) {
        showNotification('Пожалуйста, введите название', 'error');
        return;
    }

    saveEditBtn.disabled = true;
    saveEditBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Сохранение...';

    try {
        const response = await fetch(`${API_BASE_URL}/api/edit/${currentEditId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ title: newTitle })
        });

        const data = await response.json();

        if (response.ok) {
            editModal.style.display = 'none';
            showNotification('Название успешно обновлено');
            await loadLinks();
        } else {
            showNotification(`Ошибка: ${data.detail || data.error}`, 'error');
        }
    } catch (error) {
        console.error('Error updating link:', error);
        showNotification('Произошла ошибка при обновлении', 'error');
    } finally {
        saveEditBtn.disabled = false;
        saveEditBtn.innerHTML = 'Сохранить';
    }
});

// 5. УДАЛЕНИЕ ССЫЛКИ
async function deleteLink(linkId) {
    if (!confirm('Вы уверены, что хотите удалить эту ссылку?\nЭто действие нельзя отменить.')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/delete/${linkId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (response.ok) {
            showNotification('Ссылка успешно удалена');
            await loadLinks();
        } else {
            showNotification(`Ошибка: ${data.detail || data.error}`, 'error');
        }
    } catch (error) {
        console.error('Error deleting link:', error);
        showNotification('Произошла ошибка при удалении', 'error');
    }
}

// Закрытие модального окна
closeModal.addEventListener('click', () => {
    editModal.style.display = 'none';
});

cancelEditBtn.addEventListener('click', () => {
    editModal.style.display = 'none';
});

// Закрытие модального окна при клике вне его
window.addEventListener('click', (event) => {
    if (event.target === editModal) {
        editModal.style.display = 'none';
    }
});

// Загрузка ссылок при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    loadLinks();

    // Добавляем анимацию при загрузке
    document.body.style.opacity = '0';
    document.body.style.transition = 'opacity 0.3s ease';

    setTimeout(() => {
        document.body.style.opacity = '1';
    }, 100);
});

// Создание по нажатию Enter
originalUrlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        createBtn.click();
    }
});

linkTitleInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        createBtn.click();
    }
});

editTitleInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        saveEditBtn.click();
    }
});

// Автофокус на поле ввода URL
window.addEventListener('load', () => {
    originalUrlInput.focus();
});

// Периодическое обновление статистики (каждые 30 секунд)
setInterval(() => {
    const clickCounts = document.querySelectorAll('.click-count span');
    if (clickCounts.length > 0) {
        loadLinks();
    }
}, 30000);