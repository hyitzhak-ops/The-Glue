# שלב 1: משתמשים ב-Alpine רק כדי להוריד את פייתון
FROM alpine:3.18 AS python-base
RUN apk add --no-cache python3 py3-pip

# שלב 2: חוזרים ל-Image המקורי של n8n
FROM n8nio/n8n:latest

USER root

# מעתיקים את פייתון והספריות משלב 1 לשלב 2
COPY --from=python-base /usr/bin/python3 /usr/bin/python3
COPY --from=python-base /usr/lib/python3.11 /usr/lib/python3.11
COPY --from=python-base /usr/lib/libpython3.11.so.1.0 /usr/lib/

# יצירת קישור סימבולי כדי שפקודת python תעבוד
RUN ln -s /usr/bin/python3 /usr/bin/python

USER node
