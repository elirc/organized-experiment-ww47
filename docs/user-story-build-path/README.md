# User Story Build Path

This suite is a progressive ticket queue for learning by building inside this repo. The stories start with small UI changes and end with architectural work around performance, auth, and new domain behavior.

Use these stories like real tickets:

1. Read the files listed before changing anything.
2. Write down your own plan before looking at the high-level plan.
3. Make the smallest working change.
4. Run the relevant command from `package.json`, such as `npm run lint`, `npm run test`, or `npm run test:run` [package.json:5-16].
5. Explain what changed using file names and line ranges.

Difficulty progression:

- Easy stories expect safe edits in one or two UI files.
- Medium-Easy stories read existing data and touch several frontend files.
- Medium stories add a route or new client state.
- Hard stories cross frontend, backend, and database concepts.
- Expert work requires design judgment around performance, auth, caching, or a new domain concept.

Done means the acceptance criteria pass, the app still runs, permissions still make sense, and the change follows existing route-service-repository and React Query patterns [src/app/api/users/route.ts:9-29] [src/services/user-service.ts:22-67] [src/repositories/user-repository.ts:18-71] [src/hooks/use-users.ts:15-35].

When you get stuck, use this prompt with Claude or ChatGPT:

```text
I'm working on Story X. I'm stuck on Y. Here is what I've tried: Z.
Don't give me the solution. Ask me questions that help me figure it out.
Use the existing codebase patterns and ask me to point to exact files or line ranges.
```

