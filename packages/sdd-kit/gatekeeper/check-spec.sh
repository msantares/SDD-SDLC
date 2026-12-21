#!/bin/bash

# Проверка AC-1 и AC-2: наличие spec.md в каталоге задачи и статус approved.
# Сообщения об ошибках пишутся в stderr — вывод и ошибка не должны смешиваться.

if [ $# -eq 0 ]; then
  echo "Usage: $0 <path_to_spec_directory>" >&2
  exit 1
fi

SPEC_DIR=$1
SPEC_FILE="$SPEC_DIR/spec.md"

# AC-1: spec.md существует
if [ ! -f "$SPEC_FILE" ]; then
  echo "Error: spec.md not found in $SPEC_DIR" >&2
  exit 1
fi

# AC-2: status: approved
if ! grep -q "status: approved" "$SPEC_FILE"; then
  echo "Error: spec.md in $SPEC_DIR must have 'status: approved'" >&2
  exit 1
fi

echo "Success: spec.md found and status is approved in $SPEC_DIR"
exit 0
