---
paths:
  - 'apps/mobile/src/**/*.ts'
  - 'apps/mobile/src/**/*.tsx'
---

# State naming

## A state name carries its subject

- Never name a state after its condition alone. The subject is part of the name.
- Applies to `useState`, `useReducer`, Zustand store fields and any custom hook's returned
  state.

```tsx
❌ const [isOpen, setIsOpen] = useState(false)
✅ const [isMenuOpen, setIsMenuOpen] = useState(false)

❌ const [text, setText] = useState('')
✅ const [cardText, setCardText] = useState('')

❌ const [error, setError] = useState<string | null>(null)
✅ const [formError, setFormError] = useState<string | null>(null)
```

## Booleans

- A boolean keeps its `is`/`has` prefix in front of the subject: `isTranslated`,
  `isPaintingCover`, `hasMiniPlayer`.

## Scope

Production code under `src/`. Test files (`tests/`) are out.
