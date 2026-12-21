# Signal-based State Testing Guide

## Testing Hierarchy

1. State & Logic (High Priority): Тестирование сигналов в сервисах и компонентах.
2. Component Behavior: Тестирование взаимодействия.
3. View/DOM (Low Priority): Проверка рендеринга только для критических сценариев.

## Principles

- **Check Results, Not Side Effects**: При написании тестов необходимо проверять результат действия (изменение значения сигнала) вместо побочного эффекта (например, изменение класса в HTML или наличие элемента в DOM).
- **Signal-First Approach**: Приоритет отдается проверке состояния, которое управляет UI, а не самого UI.
