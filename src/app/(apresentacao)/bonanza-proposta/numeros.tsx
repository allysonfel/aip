"use client";

import { useEffect, useState } from "react";
import { reduzido, useAtivo } from "../_compartilhado/slide";

/** Número que conta até o valor final quando a tela aparece. */
export function Valor({ ate, casas = 0, atraso = 0, duracao = 1500 }: { ate: number; casas?: number; atraso?: number; duracao?: number }) {
  const ativo = useAtivo();
  const [v, setV] = useState(ate);
  useEffect(() => {
    if (!reduzido()) setV(0);
  }, []);
  useEffect(() => {
    if (!ativo) return;
    if (reduzido()) {
      setV(ate);
      return;
    }
    let raf = 0;
    const ini = performance.now() + atraso;
    const passo = (n: number) => {
      const k = Math.min(1, Math.max(0, (n - ini) / duracao));
      setV(ate * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [ativo, ate, atraso, duracao]);
  return <>{v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}</>;
}

/** Valor em milhões que conta até o final; abaixo de 1 milhão aparece em "mil". */
export function Milhoes({ ate, atraso = 0 }: { ate: number; atraso?: number }) {
  const ativo = useAtivo();
  const [v, setV] = useState(ate);
  useEffect(() => {
    if (!reduzido()) setV(0);
  }, []);
  useEffect(() => {
    if (!ativo) return;
    if (reduzido()) {
      setV(ate);
      return;
    }
    let raf = 0;
    const ini = performance.now() + atraso;
    const passo = (n: number) => {
      const k = Math.min(1, Math.max(0, (n - ini) / 1500));
      setV(ate * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [ativo, ate, atraso]);
  if (v < 0.995 && v < ate) return <>R$ {Math.round(v * 100) * 10} mil</>;
  const inteiro = Number.isInteger(ate);
  const x = inteiro ? Math.round(v) : Math.round(v * 10) / 10;
  return <>R$ {x.toLocaleString("pt-BR", { minimumFractionDigits: inteiro ? 0 : 1, maximumFractionDigits: inteiro ? 0 : 1 })} {x < 2 ? "milhão" : "milhões"}</>;
}
