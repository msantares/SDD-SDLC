#!/bin/bash

# Проверка AC-4: маркер успешного `npm run verify` создаётся CI после зелёного прогона.
# Сообщения об ошибках пишутся в stderr — вывод и ошибка не должны смешиваться.
MARKER_FILE=".verify_success"

if [ ! -f "$MARKER_FILE" ]; then
  echo "Error: Success marker file $MARKER_FILE not found." >&2
  echo "Ensure that 'npm run verify' was executed successfully and created this marker." >&2
  exit 1
fi

echo "Success: 'npm run verify' passed (marker found)."
exit 0
