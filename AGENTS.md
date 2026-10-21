<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep visible back navigation in shared AppShell/AuthShell, with destination rules in back-navigation.ts; direct links must not leave the app.
- Mount NativeExperience once in the root for Android back handling; consume dialogs first and minimize only after a second root Back press.
- Use shared safe-area CSS and dynamic viewport height for app chrome; native containers fill the device while content stays readable on tablets.
- Share campaign artwork through one asset catalogue; preserve full poster proportions in onboarding and the home gallery so embedded Arabic text remains visible.
