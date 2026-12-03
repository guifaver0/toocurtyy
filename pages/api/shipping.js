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
      `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/calculate-shipping`,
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
        'Erro na função calculate-shipping:',
        response.status
      );

      return res.status(response.status).json({
        error:
          data.error || 'Não foi possível calcular o frete.',
      });
    }

    return res.status(response.status).json(data);

  } catch (error) {
    console.error('Erro ao calcular frete:', error);
console.error('Causa:', error.cause);

    return res.status(500).json({
      error: 'Não foi possível calcular o frete. Tente novamente.',
    });
  }
}