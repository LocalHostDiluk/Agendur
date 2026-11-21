import { describe, expect, it, mock, spyOn } from "bun:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("next/navigation", () => ({
  usePathname: () => "/login",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: mock(),
    replace: mock(),
    prefetch: mock(),
    back: mock(),
    forward: mock(),
    refresh: mock(),
  }),
}));

import LoginPage from "@/app/(auth)/login/page";
import { LoginFormFields } from "@/components/auth/LoginFormFields";
import { useLoginForm } from "@/lib/hooks/use-login-form";
import * as supabaseClient from "@/lib/supabase/client";
import { notify } from "@/lib/utils/toast";

async function withMinimalDom(fn: (container: unknown) => Promise<void>) {
  type FakeNode = {
    nodeType: number;
    nodeName: string;
    tagName?: string;
    childNodes: FakeNode[];
    parentNode: FakeNode | null;
    ownerDocument: unknown;
    nodeValue?: string;
    textContent?: string;
    data?: string;
    appendChild: (child: FakeNode) => FakeNode;
    insertBefore: (child: FakeNode, ref?: FakeNode | null) => FakeNode;
    removeChild: (child: FakeNode) => FakeNode;
    addEventListener: () => void;
    removeEventListener: () => void;
    setAttribute: () => void;
    removeAttribute: () => void;
  };
  const makeNode = (nodeType: number, name: string, doc: unknown): FakeNode => {
    const node: FakeNode = {
      nodeType,
      nodeName: name,
      tagName: nodeType === 1 ? name : undefined,
      childNodes: [],
      parentNode: null,
      ownerDocument: doc,
      appendChild(child) {
        child.parentNode = node;
        node.childNodes.push(child);
        return child;
      },
      insertBefore(child, ref) {
        child.parentNode = node;
        const idx = ref ? node.childNodes.indexOf(ref) : -1;
        if (idx === -1) node.childNodes.push(child);
        else node.childNodes.splice(idx, 0, child);
        return child;
      },
      removeChild(child) {
        const idx = node.childNodes.indexOf(child);
        if (idx !== -1) node.childNodes.splice(idx, 1);
        child.parentNode = null;
        return child;
      },
      addEventListener() {},
      removeEventListener() {},
      setAttribute() {},
      removeAttribute() {},
    };
    return node;
  };
  const doc: Record<string, unknown> = {
    nodeType: 9,
    defaultView: globalThis,
    activeElement: null,
    createElement: (tag: string) => makeNode(1, tag.toUpperCase(), doc),
    createTextNode: (t: string) =>
      Object.assign(makeNode(3, "#text", doc), { nodeValue: t, textContent: t, data: t }),
    createComment: (t: string) =>
      Object.assign(makeNode(8, "#comment", doc), { nodeValue: t, data: t }),
    addEventListener() {},
    removeEventListener() {},
  };
  const g = globalThis as Record<string, unknown>;
  const prev = {
    document: g.document,
    window: g.window,
    location: g.location,
    HTMLIFrameElement: g.HTMLIFrameElement,
    IS_REACT_ACT_ENVIRONMENT: g.IS_REACT_ACT_ENVIRONMENT,
  };
  g.document = doc;
  g.window = globalThis;
  g.location = { search: "", origin: "https://agendur.test" };
  g.HTMLIFrameElement = function HTMLIFrameElement() {};
  g.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await fn(makeNode(1, "DIV", doc));
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete g[k];
      else g[k] = v;
    }
  }
}

function findElement(
  node: React.ReactNode,
  predicate: (el: React.ReactElement<Record<string, unknown>>) => boolean,
): React.ReactElement<Record<string, unknown>> | null {
  if (!React.isValidElement(node)) return null;
  const el = node as React.ReactElement<Record<string, unknown>>;
  if (predicate(el)) return el;
  const children = el.props?.children;
  if (!children) return null;
  for (const child of React.Children.toArray(children as React.ReactNode)) {
    const found = findElement(child, predicate);
    if (found) return found;
  }
  return null;
}

describe("Módulo de Login (/login) — Validación inline, recuperación y Google Próximamente", () => {
  it("renderiza el botón Continuar con Google deshabilitado con PendingBadge Próximamente", () => {
    const html = renderToStaticMarkup(<LoginPage />);

    expect(html).toContain("Continuar con Google");
    expect(html).toContain("Próximamente");
    expect(html).toContain("Inicio de sesión con Google próximamente disponible");
    expect(html).toMatch(
      /<button[^>]*disabled=""[^>]*aria-disabled="true"[^>]*>[\s\S]*Continuar con Google[\s\S]*Próximamente[\s\S]*<\/button>/,
    );
    expect(html).toContain("opacity-60 cursor-not-allowed");
  });

  it("renderiza ¿Olvidaste tu contraseña? como botón interactivo y no como span", () => {
    const html = renderToStaticMarkup(<LoginPage />);

    expect(html).toMatch(/<button[^>]*type="button"[^>]*>¿Olvidaste tu contraseña\?<\/button>/);
    expect(html).not.toMatch(/<span[^>]*>¿Olvidaste tu contraseña\?<\/span>/);

    let clicked = 0;
    const tree = LoginFormFields({
      email: "user@negocio.com",
      setEmail: () => {},
      password: "",
      setPassword: () => {},
      showPassword: false,
      setShowPassword: () => {},
      loading: false,
      onSubmit: () => {},
      onForgotPassword: () => {
        clicked += 1;
      },
    });
    const forgotBtn = findElement(
      tree,
      (el) => el.type === "button" && el.props.children === "¿Olvidaste tu contraseña?",
    );
    expect(forgotBtn).not.toBeNull();
    (forgotBtn?.props.onClick as (() => void) | undefined)?.();
    expect(clicked).toBe(1);
  });

  it("muestra emailError, passwordError con aria-invalid='true' y aviso role='status' para resetMessage", () => {
    const html = renderToStaticMarkup(
      <LoginFormFields
        email="invalido"
        setEmail={() => {}}
        password="123"
        setPassword={() => {}}
        showPassword={false}
        setShowPassword={() => {}}
        loading={false}
        onSubmit={() => {}}
        emailError="Ingresa un correo electrónico válido."
        passwordError="Ingresa tu contraseña (mínimo 6 caracteres)."
        resetLoading={true}
        resetMessage="Si el correo está registrado, recibirás un enlace para restablecer tu contraseña."
      />,
    );

    expect(html).toContain("Ingresa un correo electrónico válido.");
    expect(html).toContain("Ingresa tu contraseña (mínimo 6 caracteres).");
    expect(html).toContain('id="login-email-error"');
    expect(html).toContain('id="login-password-error"');
    expect(html).toContain('aria-describedby="login-email-error"');
    expect(html).toContain('aria-describedby="login-password-error"');
    expect(html.match(/aria-invalid="true"/g)?.length).toBe(2);
    expect(html).toContain('role="status"');
    expect(html).toContain(
      "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.",
    );
    expect(html).toMatch(
      /<button[^>]*type="button"[^>]*disabled=""[^>]*>¿Olvidaste tu contraseña\?<\/button>/,
    );
  });

  it("valida email/password inline antes de fetch, limpia errores al editar y maneja 401", async () => {
    await withMinimalDom(async (container) => {
      let hook!: ReturnType<typeof useLoginForm>;
      function Harness() {
        hook = useLoginForm();
        return null;
      }

      const originalFetch = globalThis.fetch;
      let fetchCalls = 0;
      globalThis.fetch = (async () => {
        fetchCalls += 1;
        return new Response(
          JSON.stringify({ success: false, error: "Credenciales inválidas. Verifica tu correo y contraseña." }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        );
      }) as unknown as typeof fetch;

      const errorSpy = spyOn(notify, "error").mockImplementation(() => "");
      const root = createRoot(container as unknown as Element);

      try {
        await act(async () => {
          root.render(<Harness />);
        });

        await act(async () => {
          await hook.handleSubmit({ preventDefault: () => {} } as React.FormEvent);
        });
        expect(hook.emailError).toBe("Ingresa un correo electrónico válido.");
        expect(fetchCalls).toBe(0);

        await act(async () => {
          hook.setEmail("ana@negocio.com");
        });
        expect(hook.emailError).toBe("");

        await act(async () => {
          hook.setPassword("123");
        });
        await act(async () => {
          await hook.handleSubmit({ preventDefault: () => {} } as React.FormEvent);
        });
        expect(hook.passwordError).toBe("Ingresa tu contraseña (mínimo 6 caracteres).");
        expect(fetchCalls).toBe(0);

        await act(async () => {
          hook.setPassword("123456");
        });
        expect(hook.passwordError).toBe("");

        await act(async () => {
          await hook.handleSubmit({ preventDefault: () => {} } as React.FormEvent);
        });
        expect(fetchCalls).toBe(1);
        expect(hook.passwordError).toBe("Credenciales inválidas. Verifica tu correo y contraseña.");
        expect(errorSpy).toHaveBeenCalled();

        await act(async () => {
          root.unmount();
        });
      } finally {
        globalThis.fetch = originalFetch;
        errorSpy.mockRestore();
      }
    });
  });

  it("maneja handleForgotPassword con correo inválido, válido y fallback sin env Supabase browser", async () => {
    await withMinimalDom(async (container) => {
      let hook!: ReturnType<typeof useLoginForm>;
      function Harness() {
        hook = useLoginForm();
        return null;
      }

      let resetCalls: Array<{ email: string; redirectTo: string }> = [];
      let shouldThrow = false;
      const clientSpy = spyOn(supabaseClient, "createClient").mockImplementation(() => {
        if (shouldThrow) throw new Error("Missing Supabase env");
        return {
          auth: {
            resetPasswordForEmail: async (email: string, options: { redirectTo: string }) => {
              resetCalls.push({ email, redirectTo: options.redirectTo });
              return { data: {}, error: null };
            },
          },
        } as unknown as ReturnType<typeof supabaseClient.createClient>;
      });
      const warnSpy = spyOn(notify, "warning").mockImplementation(() => "");
      const infoSpy = spyOn(notify, "info").mockImplementation(() => "");
      const root = createRoot(container as unknown as Element);

      try {
        await act(async () => {
          root.render(<Harness />);
        });

        await act(async () => {
          await hook.handleForgotPassword();
        });
        expect(hook.emailError).toContain("Ingresa tu correo electrónico arriba");
        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(resetCalls).toHaveLength(0);

        await act(async () => {
          hook.setEmail("ana@negocio.com");
        });
        await act(async () => {
          await hook.handleForgotPassword();
        });
        expect(resetCalls).toEqual([
          {
            email: "ana@negocio.com",
            redirectTo: "https://agendur.test/api/auth/callback?next=/configuracion",
          },
        ]);
        expect(hook.resetMessage).toContain("soporte@agendur.app");
        expect(hook.resetLoading).toBe(false);
        expect(infoSpy).toHaveBeenCalledTimes(1);

        resetCalls = [];
        shouldThrow = true;
        await act(async () => {
          await hook.handleForgotPassword();
        });
        expect(hook.resetMessage).toContain("soporte@agendur.app");
        expect(hook.resetLoading).toBe(false);
        expect(infoSpy).toHaveBeenCalledTimes(2);

        await act(async () => {
          root.unmount();
        });
      } finally {
        clientSpy.mockRestore();
        warnSpy.mockRestore();
        infoSpy.mockRestore();
      }
    });
  });
});
