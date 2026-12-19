# Wspólne nagłówki dla proxy do backendu. Origin usuwany: frontend i API są pod tym samym originem,
# a backend (za NPM widzi http://) uznałby https://... za cross-origin i odpowiedział 403.
proxy_http_version 1.1;
proxy_set_header Origin "";
proxy_set_header Host $http_host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-Host $http_host;
