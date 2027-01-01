"""Parte de imagem do SigLIP 2 base/16 (Google; código Apache 2.0, pesos CC BY 4.0) montada direto no OpenVINO
a partir dos pesos oficiais (google/siglip2-base-patch16-224). Gera um vetor de 768 números por recorte de pessoa.
Montagem (na construção da imagem): python siglip_ov.py montar <pesos.npz> <saida.xml>"""
import sys
import numpy as np

ALTO, LARGO = 224, 224


def montar(W: dict, alto: int = ALTO, largo: int = LARGO):
    import openvino as ov
    import openvino.opset13 as o
    f32 = lambda a: o.constant(np.ascontiguousarray(a, np.float32))
    i64 = lambda a: o.constant(np.array(a, np.int64))
    gh, gw = alto // 16, largo // 16
    N = gh * gw
    x = o.parameter([-1, 3, alto, largo], np.float32, name="imagem")  # RGB, já em [-1, 1]
    t = o.convolution(x, f32(W['vision_model.embeddings.patch_embedding.weight']), [16, 16], [0, 0], [0, 0], [1, 1])
    t = o.add(t, f32(W['vision_model.embeddings.patch_embedding.bias'].reshape(1, 768, 1, 1)))
    t = o.transpose(o.reshape(t, i64([0, 768, N]), True), i64([0, 2, 1]))  # B, N, 768
    pe = W['vision_model.embeddings.position_embedding.weight']
    if (gh, gw) != (14, 14):
        import cv2
        g = pe.reshape(14, 14, 768)
        pe = np.stack([cv2.resize(g[..., c], (gw, gh), interpolation=cv2.INTER_CUBIC) for c in range(768)], -1).reshape(-1, 768)
    t = o.add(t, f32(pe[None]))

    def ln(y, w, b):
        y = o.mvn(y, i64([-1]), True, 1e-6, "inside_sqrt")
        return o.add(o.multiply(y, f32(w)), f32(b))

    def lin(y, w, b):
        return o.add(o.matmul(y, f32(w), False, True), f32(b))

    def heads(y):  # B, n, 768 -> B, 12, n, 64
        return o.transpose(o.reshape(y, i64([0, -1, 12, 64]), True), i64([0, 2, 1, 3]))

    def atencao(q, k, v):
        a = o.multiply(o.matmul(q, k, False, True), f32(np.array(0.125, np.float32)))
        a = o.softmax(a, -1)
        r = o.matmul(a, v, False, False)
        return o.reshape(o.transpose(r, i64([0, 2, 1, 3])), i64([0, -1, 768]), True)

    for i in range(12):
        g = lambda s: W[f'vision_model.encoder.layers.{i}.{s}']
        y = ln(t, g('layer_norm1.weight'), g('layer_norm1.bias'))
        q = heads(lin(y, g('self_attn.q_proj.weight'), g('self_attn.q_proj.bias')))
        k = heads(lin(y, g('self_attn.k_proj.weight'), g('self_attn.k_proj.bias')))
        v = heads(lin(y, g('self_attn.v_proj.weight'), g('self_attn.v_proj.bias')))
        t = o.add(t, lin(atencao(q, k, v), g('self_attn.out_proj.weight'), g('self_attn.out_proj.bias')))
        y = ln(t, g('layer_norm2.weight'), g('layer_norm2.bias'))
        y = o.gelu(lin(y, g('mlp.fc1.weight'), g('mlp.fc1.bias')), "tanh")
        t = o.add(t, lin(y, g('mlp.fc2.weight'), g('mlp.fc2.bias')))
    t = ln(t, W['vision_model.post_layernorm.weight'], W['vision_model.post_layernorm.bias'])
    # cabeça MAP
    wi, bi = W['vision_model.head.attention.in_proj_weight'], W['vision_model.head.attention.in_proj_bias']
    qp = W['vision_model.head.probe'].reshape(1, 768) @ wi[:768].T + bi[:768]
    q = f32(qp.reshape(1, 12, 1, 64))
    k = heads(lin(t, wi[768:1536], bi[768:1536]))
    v = heads(lin(t, wi[1536:], bi[1536:]))
    y = atencao(q, k, v)  # B, 1, 768
    y = lin(y, W['vision_model.head.attention.out_proj.weight'], W['vision_model.head.attention.out_proj.bias'])
    z = ln(y, W['vision_model.head.layernorm.weight'], W['vision_model.head.layernorm.bias'])
    z = o.gelu(lin(z, W['vision_model.head.mlp.fc1.weight'], W['vision_model.head.mlp.fc1.bias']), "tanh")
    y = o.add(y, lin(z, W['vision_model.head.mlp.fc2.weight'], W['vision_model.head.mlp.fc2.bias']))
    y = o.reshape(y, i64([-1, 768]), False)
    return ov.Model([y], [x], "siglip2_visao")


class Visao:
    """Vetor de aparência (normalizado) de recortes BGR de pessoa."""

    def __init__(self, xml: str, threads: int = 1):
        import openvino as ov
        core = ov.Core()
        self.m = core.compile_model(xml, "CPU", {"INFERENCE_NUM_THREADS": threads, "PERFORMANCE_HINT": "LATENCY"})

    def vetores(self, crops: list) -> np.ndarray:
        import cv2
        x = np.stack([cv2.cvtColor(cv2.resize(c, (LARGO, ALTO), interpolation=cv2.INTER_LINEAR), cv2.COLOR_BGR2RGB) for c in crops]).astype(np.float32)
        x = (x / 127.5 - 1.0).transpose(0, 3, 1, 2)
        v = self.m(x)[0]
        return v / np.maximum(1e-6, np.linalg.norm(v, axis=1, keepdims=True))


if __name__ == '__main__' and sys.argv[1] == 'montar':
    import openvino as ov
    W = dict(np.load(sys.argv[2]))
    W = {k: v for k, v in W.items() if k.startswith('vision_model.')}
    ov.save_model(montar(W), sys.argv[3], compress_to_fp16=True)
    print('ok', sys.argv[3])
