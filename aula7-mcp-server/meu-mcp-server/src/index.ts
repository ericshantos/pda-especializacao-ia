#!/usr/bin/env node
// meu-mcp-server: MCP server do laboratório IARA⁺⁺, transporte stdio.
//
// Uma tool só, de leitura: buscar_membros_por_pesquisa.
// Escopo e travas: DECISAO-ESCOPO.md. Lógica: ferramentas.ts.
//
// REGRA DE SERVER STDIO: nada de console.log. O stdout é o cano do protocolo;
// para depurar, use console.error (vai para o stderr).

import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import {
  ErroDaTool,
  LIMITES,
  buscarMembrosPorPesquisa,
  formatarResultado,
  origemDaApi,
} from "./ferramentas.js";

// Endereço da API do IARA. Só a origem é usada; as rotas são fixas no código.
const API_URL = origemDaApi(process.env.IARA_API_URL ?? "http://localhost:3000");

const server = new McpServer({ name: "iara-membros", version: "0.1.0" });

server.registerTool(
  "buscar_membros_por_pesquisa",
  {
    title: "Membros do IARA por tema de pesquisa",
    description:
      "Lista quem trabalha num tema de pesquisa no laboratório IARA⁺⁺ (UFABC): procura as linhas " +
      "de pesquisa cujo título contém o tema e devolve, para cada uma, o nome e o nível acadêmico " +
      "(Graduação, Mestrado, Doutorado) dos membros. Use quando perguntarem quem pesquisa um " +
      "assunto no laboratório, com quem falar sobre um tema ou quem pode orientar/ajudar numa área. " +
      "Só lê dados públicos; não devolve contato, Lattes, LinkedIn nem ano de ingresso.",
    inputSchema: z.object({
      tema: z
        .string()
        .min(LIMITES.temaMin)
        .max(LIMITES.temaMax)
        .describe(
          "Parte do título da linha de pesquisa, sem diferenciar maiúsculas e acentos. " +
            "Ex.: 'visão computacional', 'robótica', 'NLP'.",
        ),
    }),
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ tema }) => {
    try {
      const resultado = await buscarMembrosPorPesquisa(tema, { apiUrl: API_URL });
      return { content: [{ type: "text", text: formatarResultado(resultado) }] };
    } catch (erro) {
      // Erro conhecido: mensagem curta para o modelo. Erro inesperado: detalhe só no stderr.
      if (!(erro instanceof ErroDaTool)) console.error(erro);
      const texto =
        erro instanceof ErroDaTool ? erro.message : "Erro interno na busca de membros.";
      return { content: [{ type: "text", text: texto }], isError: true };
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`iara-membros no ar (stdio), lendo ${API_URL}`);
