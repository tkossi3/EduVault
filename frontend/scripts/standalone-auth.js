/* Authentication for the dedicated login and registration pages. */
(() => {
    const config = window.EDUVAULT_CONFIG || {};
    const store = window.EduVaultStore;
    const form = document.querySelector("#standalone-login-form, #standalone-register-form");
    const feedback = document.querySelector("#login-feedback, #register-feedback");
    const googleButton = document.querySelector("#login-google-btn, #signup-google-btn");
    const legalConsent = document.querySelector("#signup-legal-consent");

    if (!form || !feedback) return;

    // Client partagé créé par scripts/supabase-api.js (null si Supabase n'est pas configuré).
    const client = window.EduVaultSupabase || null;

    const isSignup = form.id === "standalone-register-form";
    const showFeedback = (message, isSuccess = false) => {
        feedback.className = isSuccess ? "form-feedback is-success" : "form-feedback";
        feedback.textContent = message;
    };
    const requireClient = () => {
        if (client) return true;
        showFeedback("Connexion indisponible : vérifiez la configuration publique Supabase.");
        return false;
    };
    const saveAuthenticatedProfile = (user, fallback = {}) => {
        if (!store || !user) return;
        const metadata = user.user_metadata || {};
        store.loginUser({
            id: user.id,
            email: user.email || fallback.email || "",
            name: metadata.name || metadata.full_name || fallback.name || user.email?.split("@")[0] || "Étudiant",
            created_at: user.created_at,
            institution: metadata.institution || fallback.institution,
            program: metadata.program || fallback.program,
            level: metadata.level || fallback.level
        });
    };
    const setBusy = (busy) => {
        form.querySelector('button[type="submit"]')?.toggleAttribute("disabled", busy);
        if (googleButton) googleButton.disabled = busy;
    };

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (isSignup && !legalConsent?.checked) {
            showFeedback("Veuillez accepter les conditions et consulter la politique de confidentialité.");
            return;
        }
        if (!requireClient()) return;

        const values = new FormData(form);
        const email = String(values.get("email") || "").trim();
        const password = String(values.get("password") || "");
        const profile = {
            name: String(values.get("name") || email.split("@")[0]).trim(),
            email,
            institution: String(values.get("institution") || ""),
            program: String(values.get("program") || ""),
            level: String(values.get("level") || "")
        };
        setBusy(true);
        showFeedback("");

        try {
            const result = isSignup
                ? await client.auth.signUp({
                    email,
                    password,
                    options: {
                        data: { ...profile, full_name: profile.name },
                        emailRedirectTo: `${window.location.origin}/pages/login`
                    }
                })
                : await client.auth.signInWithPassword({ email, password });

            if (result.error) {
                showFeedback(result.error.message);
                return;
            }

            if (isSignup && !result.data.session) {
                showFeedback("Compte créé. Vérifiez vos e-mails pour confirmer l’inscription.", true);
                return;
            }

            saveAuthenticatedProfile(result.data.user, profile);
            showFeedback(isSignup ? "Compte créé. Redirection…" : "Connexion réussie. Redirection…", true);
            window.setTimeout(() => {
                window.EduVaultNavigation?.markInternal(`${window.location.origin}/pages/profile`);
                window.location.assign(`${window.location.origin}/pages/profile`);
            }, 350);
        } catch (error) {
            console.error("Échec de l’authentification.", error);
            showFeedback(error instanceof Error ? error.message : "La connexion a échoué. Réessayez.");
        } finally {
            setBusy(false);
        }
    });

    googleButton?.addEventListener("click", async () => {
        if (isSignup && !legalConsent?.checked) {
            showFeedback("Veuillez accepter les conditions et consulter la politique de confidentialité.");
            return;
        }
        if (!requireClient()) return;
        setBusy(true);
        showFeedback("");

        try {
            const { error } = await client.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo: `${window.location.origin}/pages/profile`
                }
            });
            if (error) showFeedback(error.message);
        } catch (error) {
            console.error("La connexion Google a échoué.", error);
            showFeedback(error instanceof Error ? error.message : "La connexion Google a échoué. Réessayez.");
        } finally {
            setBusy(false);
        }
    });
})();
