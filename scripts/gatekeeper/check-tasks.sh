#!/bin/bash

# Проверка AC-3 и AC-5 для всех tasks.md в specs/ (000-template исключается).
# Сообщения об ошибках пишутся в stderr — вывод и ошибка не должны смешиваться.

FILES=$(find specs -name "tasks.md" -not -path "*/000-template/*")

if [ -z "$FILES" ]; then
  echo "No tasks.md files found in specs/."
  exit 0
fi

# AC-3: незакрытых задач быть не должно
for file in $FILES; do
  if grep -qE '^[[:space:]]*-[[:space:]]*\[ \]' "$file"; then
    echo "Error: Open tasks found in $file" >&2
    exit 1
  fi
done

# AC-5: у каждой задачи должно быть поле Test_Reference.
# Задача — строка `- [x] ...`; Test_Reference может стоять в этой же строке
# или в блоке до следующей задачи.
for file in $FILES; do
  task_line=""
  has_ref=0
  while IFS= read -r line || [ -n "$line" ]; do
    if [[ "$line" =~ ^[[:space:]]*-[[:space:]]*\[[xX]\] ]]; then
      if [ -n "$task_line" ] && [ "$has_ref" -eq 0 ]; then
        echo "Error: Missing Test_Reference in task: $task_line (in $file)" >&2
        exit 1
      fi
      task_line="$line"
      if [[ "$line" == *"Test_Reference"* ]]; then
        has_ref=1
      else
        has_ref=0
      fi
    elif [ -n "$task_line" ] && [[ "$line" == *"Test_Reference"* ]]; then
      has_ref=1
    fi
  done < "$file"

  if [ -n "$task_line" ] && [ "$has_ref" -eq 0 ]; then
    echo "Error: Missing Test_Reference in task: $task_line (in $file)" >&2
    exit 1
  fi
done

echo "All checks passed!"
exit 0
