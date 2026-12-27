import { beforeEach, describe, expect, it } from "vitest";
import { readCrmClients, writeCrmClients } from "@/lib/crm";

describe("CRM da Mimo Shop", () => {
  beforeEach(() => window.localStorage.clear());

  it("mescla cadastro, conta pública, CRM legado e pedido sem duplicar ou perder histórico", () => {
    window.localStorage.setItem(
      "mimo_customers",
      JSON.stringify([
        {
          firstName: "Ana",
          lastName: "Mimo",
          email: "ana@example.com",
          phone: "11999998888",
          cpf: "529.982.247-25",
          createdAt: "2026-10-01T12:00:00.000Z",
          totalSpent: 40,
          purchases: [{ id: "WEB-1", total: 40, items: ["1x Chaveiro"] }],
          savedCards: [
            { brand: "Visa", last4: "4111", cardNumber: "4111111111111111", cvv: "123" },
          ],
          address: {
            street: "Rua das Flores",
            city: "São Paulo",
            state: "SP",
            postalCode: "01000-000",
          },
        },
        {
          firstName: "Bia",
          lastName: "Google",
          email: "bia@example.com",
          phone: "",
          cpf: "",
          createdAt: "2026-11-01T12:00:00.000Z",
          totalSpent: 0,
          purchases: [],
          savedCards: [],
          origin: "Google",
          address: {},
        },
      ]),
    );
    window.localStorage.setItem(
      "mimo_current_customer",
      JSON.stringify({ email: "ana@example.com" }),
    );
    window.localStorage.setItem(
      "mimo_crm_clients",
      JSON.stringify({
        clients: [
          {
            id: "client-ana",
            name: "Ana Mimo",
            email: "ana@example.com",
            origin: "Conta site",
            notes: "Cliente antiga",
          },
        ],
      }),
    );
    window.localStorage.setItem(
      "mimo3d-panel-local-v1",
      JSON.stringify({
        clients: [
          {
            id: "client-ana",
            name: "Ana Mimo",
            email: "ana@example.com",
            phone: "11999998888",
            origin: "Mimo Shop",
            total_spent: 40,
            purchase_history: [{ orderNumber: "WEB-1", total: 40 }],
          },
        ],
        orders: [],
        orderItems: [],
      }),
    );
    window.localStorage.setItem(
      "mimo_orders",
      JSON.stringify([
        {
          orderNumber: "WEB-2",
          email: "ana@example.com",
          customerName: "Ana Mimo",
          total: 25,
          items: [{ name: "Mini vaso", quantity: 1 }],
        },
      ]),
    );

    const clients = readCrmClients();

    const ana = clients.find((client) => client.email === "ana@example.com");
    const bia = clients.find((client) => client.email === "bia@example.com");
    expect(clients).toHaveLength(2);
    expect(ana).toMatchObject({
      email: "ana@example.com",
      cpf: "529.982.247-25",
      postal_code: "01000-000",
      total_spent: 65,
      order_count: 2,
      origin: "Checkout",
      notes: "Cliente antiga",
      saved_cards: [{ brand: "Visa", last4: "4111" }],
    });
    expect(bia?.origin).toBe("Google");
    expect(JSON.stringify(clients)).not.toContain("4111111111111111");
    expect(JSON.stringify(clients)).not.toContain('"cvv"');
    expect(ana?.purchase_history).toHaveLength(2);
  });

  it("persiste clientes importados sem número completo ou CVV de cartão", () => {
    writeCrmClients([
      {
        id: "client-1",
        name: "Lia",
        cardNumber: "4111111111111111",
        cvv: "123",
        saved_cards: [{ brand: "Visa", last4: "4111", number: "4111111111111111", cvv: "123" }],
      },
    ]);

    const stored = window.localStorage.getItem("mimo_crm_clients") ?? "";
    expect(stored).toContain('"last4":"4111"');
    expect(stored).not.toContain("4111111111111111");
    expect(stored).not.toContain('"cvv"');
  });
});
