---
title: "Weight Spectra Induced Efficient Model Adaptation"
collection: publications
lang: en
category: manuscripts
permalink: /publication/2025-05-29-Weight-Spectra/
date: 2025-05-29
venue: arXiv
authors:
  - Chongjie Si
  - Xuankun Yang
  - Muqing Liu
  - Yadao Wang
  - Xiaokang Yang
  - Wenbo Su
  - Bo Zheng
  - Wei Shen
paperurl: https://arxiv.org/abs/2505.23099
bibtexurl: https://arxiv.org/bibtex/2505.23099
excerpt: "A study of how fine-tuning changes weight spectra leads to a method that rescales the dominant singular directions."
excerpt_zh: "全量微调主要改变权重矩阵中较大的奇异值及其对应方向。基于这一观察，我们只学习对主奇异方向的缩放，以降低模型适配成本。"
art: spectra
---

Large-scale foundation models have demonstrated remarkable versatility across a wide range of downstream tasks. However, fully fine-tuning these models incurs prohibitive computational costs, motivating the development of Parameter-Efficient Fine-Tuning (PEFT) methods such as LoRA, which introduces low-rank updates to pre-trained weights. Despite their empirical success, the underlying mechanisms by which PEFT modifies model parameters remain underexplored. In this work, we present a systematic investigation into the structural changes of weight matrices during fully fine-tuning. Through singular value decomposition (SVD), we reveal that fine-tuning predominantly amplifies the top singular values while leaving the remainder largely intact, suggesting that task-specific knowledge is injected into a low-dimensional subspace. Furthermore, we find that the dominant singular vectors are reoriented in task-specific directions, whereas the non-dominant subspace remains stable. Building on these insights, we propose a novel method that leverages learnable rescaling of top singular directions, enabling precise modulation of the most influential components without disrupting the global structure. Our approach achieves consistent improvements over strong baselines across multiple tasks, highlighting the efficacy of structurally informed fine-tuning.
