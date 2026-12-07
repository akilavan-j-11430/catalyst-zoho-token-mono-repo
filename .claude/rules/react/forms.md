---
paths:
  - "apps/web/**"
---

# Forms

**Every form is react-hook-form.** No `useState` per field, no hand-rolled `onChange`.

Rules reach the form as a `Resolver`, and the resolver lives **in the component that owns
the form** - `sign-up-form.tsx` is the worked example. One form's rules are used by one
form, and a file that exists only to move fifteen lines somewhere else buys nothing; it
moves out when a second form needs the same rules, and that form tells you what the shared
shape is. This is the general rule in `.claude/CLAUDE.md` about what earns a file.

The resolver returns cleaned values - trimmed, coerced - so whatever submits them never
repeats that work. `FormField` (`components/shared/form-field.tsx`) takes the result of
`register` as its `field` prop.

Client-side rules are for the person typing, not for the server. The route the form calls -
`POST /api/users` in `apps/server/src/routes/user.ts` - validates the same input again with
its own zod schema and is the one that decides; these two never share code, because the
browser's copy can be skipped and the server's cannot.

## Calling the server

The form writes with `useMutation` over a `ServerApi` method, so `isPending` covers the whole
round trip. A 400 from the server carries the field it rejected (`{ status: "error",
message, field }`), and `ServerApi` hands that back as a result rather than a rejection, so
the form decides what each outcome shows:

```ts
const registration = useMutation({
  mutationFn: (user: NewUser) => ServerApi.registerUser(user),
  onSuccess: (result: RegisterResult) => {
    if (!result.ok) {
      // The server's own check, on a field the browser's rules let through.
      if (result.field in EMPTY) {
        setError(result.field as keyof NewUser, { message: result.problem });
      } else {
        toast.error(result.problem);
      }
      return;
    }
    toast.success("Check your email", { description: `...${result.registered.emailId}` });
    reset(EMPTY);
  },
  onError: () => {
    toast.error("Your account could not be created. Please try again.");
  },
});

<form onSubmit={handleSubmit((user) => registration.mutate(user))} noValidate>
```

- **A field the server rejected goes on that field**, with `setError`, so it reads like the
  browser's own rules. A `field` the form does not have is a toast.
- **Anything else that fails is a toast the form raises**, in words a person can act on. The
  server answers a 500 with `"Something went wrong."` and logs the real error, so the form
  never shows the error's message.
- **Success is the form's to say** - a toast, a navigation, a reset - since every success is
  different.
- **The wait shows from the click**: the form swaps itself for `Loader` while `isPending`,
  as `SignUpForm` does, or disables its submit button with a pending label
  (`component-design.md`).
- **A write a page shows is read again.** After a create, update or delete that changes what
  a page lists, `onSuccess` calls `queryClient.invalidateQueries({ queryKey: [...] })` for
  that page's query, so the list reads again. Without it the list stays as it was until a
  reload. Sign-up changes nothing a page shows, so it has none.
