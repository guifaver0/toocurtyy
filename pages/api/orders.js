const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL;

const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');

    return res.status(405).json({
      error: 'Método não permitido.',
    });
  }

  try {
    if (!supabaseUrl || !supabasePublishableKey) {
      throw new Error(
        'Configurações do Supabase não encontradas.'
      );
    }

    const response = await fetch(
      `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/create-order`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabasePublishableKey,
        },
        body: JSON.stringify(req.body),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(
        'Erro na função create-order:',
        response.status
      );

      return res.status(response.status).json({
        error:
          response.status === 400
            ? data.error || 'Dados inválidos.'
            : 'Não foi possível registrar o pedido.',
      });
    }

    return res.status(response.status).json(data);

  } catch (error) {
    console.error(
      'Erro ao registrar pedido:',
      error.message
    );

    return res.status(500).json({
      error:
        'Não foi possível registrar o pedido. Tente novamente.',
    });
  }
}
