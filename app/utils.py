from fastapi import HTTPException
import validators

def validate_url(url: str) -> bool:
    """Валидация URL"""
    return validators.url(url)

def ensure_https(url: str) -> str:
    """Добавление https:// если отсутствует протокол"""
    if not url.startswith(('http://', 'https://')):
        return f'https://{url}'
    return url

def get_base_url(request):
    """Получение базового URL для формирования коротких ссылок"""
    return f"{request.url.scheme}://{request.url.netloc}/"