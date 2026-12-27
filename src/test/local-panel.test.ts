import { beforeEach, describe, expect, it } from "vitest";
import {
  isPanelDataBackup,
  localPanelActions,
  readPanelData,
  resetLocalPanel,
} from "@/lib/local-panel";
import { authorizeAdminSession, writePanelProfile } from "@/lib/local-session";

describe("Painel local", () => {
  beforeEach(() => {
    window.localStorage.clear();
    authorizeAdminSession();
    resetLocalPanel();
  });

  it("semeia seis kits e oito produtos avulsos com dados comerciais não confirmados em branco", () => {
    const data = readPanelData();
    expect(data.products.filter((product) => product.kind === "kit")).toHaveLength(6);
    expect(data.products.filter((product) => product.kind === "product")).toHaveLength(8);
    expect(
      data.products.find((product) => product.name === "Cronos Rex — Kit Escolar"),
    ).toMatchObject({
      image_url: "/KITS/Gemini_Generated_Image (21).jpeg",
      status: "published",
      sale_price: null,
    });
    expect(
      data.products.find((product) => product.name === "Identificadores de Lápis Personalizáveis"),
    ).toMatchObject({
      sale_price: null,
      stock_quantity: null,
    });
    expect(data.profile?.display_name).toBe("Isabela");
  });

  it("persiste menu público, contatos e conteúdo de empreendedores no backup local", async () => {
    const menu = [{ id: "custom", label: "Coleção nova", href: "/colecao-nova", visible: true }];
    const contacts = {
      whatsappNumber: "5511999998888",
      whatsappMessage: "Olá, Mimo Shop!",
      email: "oi@example.com",
      instagram: "mimoshop",
    };
    await localPanelActions.savePublicMenu({ data: menu });
    await localPanelActions.saveStoreContacts({ data: contacts });

    expect(readPanelData()).toMatchObject({
      publicMenu: menu,
      storeContacts: contacts,
    });

    expect(isPanelDataBackup(readPanelData())).toBe(true);
  });

  it("persiste a capa ordenada sem reidratar fotos removidas do produto original", async () => {
    const original = readPanelData().products.find(
      (product) => product.id === "chaveiro-nome-personalizavel",
    );
    expect(original?.images?.[0]).toBe("/produtos/kits/chaveiroceu.jpeg");

    await localPanelActions.saveProduct({
      data: {
        id: "chaveiro-nome-personalizavel",
        name: "Chaveiro Nome Personalizável",
        description: "Item atualizado.",
        collection: "VOLTA ÀS AULAS",
        category: "Avulsos",
        kind: "product",
        status: "draft",
        images: ["data:image/jpeg;base64,bm92YQ==", "/detalhe.jpeg"],
      },
    });
    await localPanelActions.saveProduct({
      data: {
        id: "chaveiro-nome-personalizavel",
        name: "Chaveiro Nome Personalizável",
        description: "Item atualizado.",
        collection: "VOLTA ÀS AULAS",
        category: "Avulsos",
        kind: "product",
        status: "draft",
        images: ["/detalhe.jpeg"],
      },
    });

    const saved = readPanelData().products.find(
      (product) => product.id === "chaveiro-nome-personalizavel",
    );
    expect(saved?.images).toEqual(["/detalhe.jpeg"]);
    expect(saved?.image_url).toBe("/detalhe.jpeg");
    expect(saved?.photo_urls).toEqual([]);
  });

  it("registra solicitação pública na fila sem cobrança", async () => {
    await localPanelActions.saveRequest({
      data: {
        customerName: "Cliente teste",
        contact: "teste@example.com",
        collection: "PETS",
        productName: "Ossinho personalizado",
        personalizationLevel: "name",
        firstName: "Bento",
        colorChoice: null,
        photoConsent: true,
        origin: "Empreendedores",
        photoPath: "data:image/png;base64,dGVzdA==",
        notes: null,
      },
    });

    const request = readPanelData().requests[0];
    expect(request?.status).toBe("new");
    expect(request?.product_name).toBe("Ossinho personalizado");
    expect(request?.photo_consent).toBe(true);
    expect((request as typeof request & { origin?: string })?.origin).toBe("Empreendedores");
    expect(request?.photo_path).toBe("data:image/png;base64,dGVzdA==");
  });

  it("registra pedidos do carrinho na fila com cliente e itens", async () => {
    await localPanelActions.saveStoreOrder({
      data: {
        customerName: "Cliente da loja",
        whatsapp: "11999998888",
        totalAmount: 32.9,
        notes: "Resumo do pedido",
        items: [
          {
            itemId: "chaveiro-nome-personalizavel",
            name: "Chaveiro Nome Personalizável",
            quantity: 1,
            price: 32.9,
            firstName: "Lia",
            color: "Lilás",
            notes: "",
          },
        ],
      },
    });

    const data = readPanelData();
    expect(data.orders[0]).toMatchObject({ channel: "Mimo Shop", total_amount: 32.9 });
    expect(data.clients[0]).toMatchObject({ name: "Cliente da loja", contact: "11999998888" });
    expect(data.orderItems[0]).toMatchObject({
      item_name: "Chaveiro Nome Personalizável",
      quantity: 1,
    });
    expect(data.finances[0]).toMatchObject({
      entry_type: "income",
      category: "Venda",
      amount: 32.9,
      source_key: expect.stringMatching(/^WEB-/),
    });
  });

  it("sincroniza cadastro e compra no mesmo registro do CRM por e-mail", async () => {
    const customer = {
      firstName: "Cliente",
      lastName: "Mimo",
      email: "cliente@example.com",
      phone: "(11) 99999-8888",
      cpf: "529.982.247-25",
      createdAt: "2026-12-01T00:00:00.000Z",
      totalSpent: 0,
      purchases: [],
      address: {
        postalCode: "01310100",
        street: "Avenida Paulista",
        neighborhood: "Bela Vista",
        city: "São Paulo",
        state: "SP",
        number: "10",
        complement: "Casa",
      },
    };
    await localPanelActions.syncShopCustomer({ data: { customer } });
    await localPanelActions.saveStoreOrder({
      data: {
        customerName: "Cliente Mimo",
        email: "cliente@example.com",
        whatsapp: customer.phone,
        totalAmount: 44,
        address: customer.address,
        items: [{ itemId: "item-1", name: "Produto", quantity: 1, price: 44 }],
      },
    });

    const clients = readPanelData().clients;
    expect(clients).toHaveLength(1);
    expect(clients[0]).toMatchObject({
      email: "cliente@example.com",
      cpf: customer.cpf,
      postal_code: "01310100",
      total_spent: 44,
      order_count: 1,
    });
  });

  it("mantém contatos e endereço de clientes importados ao editar o CRM", async () => {
    await localPanelActions.saveClient({
      data: {
        id: "imported-customer",
        name: "Cliente importada",
        contact: "cliente@example.com",
        email: "cliente@example.com",
        phone: "11999998888",
        cpf: "529.982.247-25",
        address: {
          street: "Rua das Flores",
          city: "São Paulo",
          state: "SP",
          postalCode: "01000-000",
        },
        postalCode: "01000-000",
        totalSpent: 55,
        orderCount: 2,
        purchaseHistory: [{ orderNumber: "WEB-1", total: 55 }],
        savedCards: [{ brand: "Visa", last4: "4111" }],
      },
    });
    await localPanelActions.saveClient({
      data: {
        name: "Cliente atualizada",
        email: "cliente@example.com",
      },
    });

    const clients = readPanelData().clients;
    expect(clients).toHaveLength(1);
    expect(clients[0]).toMatchObject({
      name: "Cliente atualizada",
      email: "cliente@example.com",
      phone: "11999998888",
      cpf: "529.982.247-25",
      postal_code: "01000-000",
      total_spent: 55,
      order_count: 2,
      purchase_history: [{ orderNumber: "WEB-1", total: 55 }],
    });
  });

  it("reconhece somente backups com as listas essenciais", () => {
    expect(
      isPanelDataBackup({
        products: [],
        finances: [],
        requests: [],
        orders: [],
        orderItems: [],
        clients: [],
      }),
    ).toBe(true);
    expect(isPanelDataBackup({ products: [] })).toBe(false);
  });

  it("salva saldo, receita e plano da impressora localmente", async () => {
    await localPanelActions.saveSettings({
      data: {
        openingBalance: 250,
        displayName: "Isabella",
        preferences: {},
      },
    });
    await localPanelActions.saveFinancialEntry({
      data: {
        description: "Venda da loja",
        entryDate: "2026-12-20",
        entryType: "income",
        category: "Venda",
        amount: 89.9,
        channel: "Loja",
        notes: null,
        recurrence: "none",
        sourceKey: null,
      },
    });
    await localPanelActions.saveAssetPlan({
      data: {
        id: "printer-plan",
        name: "Impressora 3D",
        kind: "printer",
        totalAmount: 1200,
        installmentCount: 10,
        installmentAmount: 120,
        paidInstallments: 2,
      },
    });

    const data = readPanelData();
    expect(data.settings?.opening_balance).toBe(250);
    expect(data.finances[0]).toMatchObject({
      description: "Venda da loja",
      amount: 89.9,
      channel: "Loja",
    });
    expect(data.assetPlans?.find((plan) => plan.kind === "printer")).toMatchObject({
      total_amount: 1200,
      installment_count: 10,
      installment_amount: 120,
      paid_installments: 2,
    });
  });

  it("salva consentimento de novidades no cliente", async () => {
    await localPanelActions.saveClient({
      data: {
        name: "Cliente teste",
        contact: "cliente@example.com",
        origin: "Loja pública",
        notes: null,
        consent: true,
        newsletterConsent: true,
        status: "lead",
      },
    });

    expect(readPanelData().clients[0]).toMatchObject({
      name: "Cliente teste",
      consent: true,
      newsletter_consent: true,
    });
  });

  it("bloqueia alterações financeiras para outros perfis", async () => {
    writePanelProfile("Somente leitura");

    await expect(
      localPanelActions.saveFinancialEntry({
        data: {
          description: "Alteração negada",
          entryDate: "2026-12-24",
          entryType: "income",
          category: "Venda",
          amount: 10,
        },
      }),
    ).rejects.toThrow("Somente o perfil Isabela pode alterar estes dados.");
    expect(readPanelData().finances).toHaveLength(0);
  });
});
