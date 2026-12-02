import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
console.log('TIPO DA CHAVE:', supabaseSecretKey?.split('_')[0]);

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error('Configurações do Supabase não encontradas.');
}
console.log('AMBIENTE DO SERVIDOR:', typeof window);
const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Método não permitido.',
    });
  }

  try {
    const { customer, address, payment_method, items } = req.body;

    if (
      !customer?.name ||
      !customer?.email ||
      !customer?.phone ||
      !address ||
      !payment_method ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        error: 'Preencha os dados obrigatórios.',
      });
    }

    if (!['pix', 'credit_card'].includes(payment_method)) {
      return res.status(400).json({
        error: 'Forma de pagamento inválida.',
      });
    }

    const normalizedItems = items.map((item) => ({
      product_id: Number(item.product_id),
      size: String(item.size || ''),
      color: String(item.color || ''),
      quantity: Number(item.quantity),
    }));

    if (
      normalizedItems.some(
        (item) =>
          !Number.isInteger(item.product_id) ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > 20 ||
          !item.size ||
          !item.color
      )
    ) {
      return res.status(400).json({
        error: 'Itens do carrinho inválidos.',
      });
    }

    const productIds = [
      ...new Set(normalizedItems.map((item) => item.product_id)),
    ];

    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, name, price, sizes, colors')
      .in('id', productIds)
      .eq('active', true);

    if (productsError) {
      console.error('ERRO AO BUSCAR PRODUTOS:', productsError);
      throw productsError;
    }

    if (!products || products.length !== productIds.length) {
      return res.status(400).json({
        error: 'Um ou mais produtos não estão disponíveis.',
      });
    }

    const orderItems = normalizedItems.map((item) => {
      const product = products.find((p) => p.id === item.product_id);

      if (!product) {
        throw new Error('Produto não encontrado.');
      }

      if (
        Array.isArray(product.sizes) &&
        product.sizes.length > 0 &&
        !product.sizes.includes(item.size)
      ) {
        throw new Error(`Tamanho indisponível para ${product.name}.`);
      }

      const availableColors = Array.isArray(product.colors)
        ? product.colors.map((color) =>
            typeof color === 'object' && color !== null
              ? String(color.name || color.label || '')
              : String(color)
          )
        : [];

      if (availableColors.length > 0 && !availableColors.includes(item.color)) {
        throw new Error(`Cor indisponível para ${product.name}.`);
      }

      return {
        product_id: product.id,
        product_name: product.name,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
        unit_price: Number(product.price),
      };
    });

    const total = orderItems.reduce(
      (sum, item) => sum + item.unit_price * item.quantity,
      0
    );

    const { error: customerError } = await supabase.from('customers').upsert(
      {
        name: String(customer.name).trim(),
        email: String(customer.email).trim().toLowerCase(),
        phone: String(customer.phone).trim(),
      },
      {
        onConflict: 'email',
      }
    );

    if (customerError) {
      throw customerError;
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        customer_name: String(customer.name).trim(),
        customer_email: String(customer.email).trim().toLowerCase(),
        customer_phone: String(customer.phone).trim(),
        address,
        total,
        status: 'pending',
        payment_method,
      })
      .select('id')
      .single();

    if (orderError) {
      throw orderError;
    }

    const itemsToInsert = orderItems.map((item) => ({
      ...item,
      order_id: order.id,
    }));

    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(itemsToInsert);

    if (itemsError) {
      await supabase.from('orders').delete().eq('id', order.id);

      throw itemsError;
    }

    return res.status(201).json({
      success: true,
      order_id: order.id,
      total,
      status: 'pending',
      message: 'Pedido registrado. Pagamento ainda não confirmado.',
    });
  } catch (error) {
    console.error('Erro ao registrar pedido:', error.message);

    return res.status(500).json({
      error: error.message || 'Não foi possível registrar o pedido.',
    });
  }
}
