import { BookHeart, MapPin, MessageSquarePlus, Star } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BRAZIL_STATES,
  FEATURED_BRAZIL_REVIEWS,
} from '../data/projectBookData';
import { fetchPublicReviews, submitProjectReview } from '../firebase';
import type { ProjectItem, ProjectReview } from '../types';

interface StoryAndReviewsFooterProps {
  projects: ProjectItem[];
}

export const StoryAndReviewsFooter: React.FC<StoryAndReviewsFooterProps> = ({
  projects,
}) => {
  const visibleProjects = useMemo(
    () => projects.filter((p) => p.visible).sort((a, b) => a.order - b.order),
    [projects]
  );

  const [communityReviews, setCommunityReviews] = useState<ProjectReview[]>([]);
  const [selectedStateFilter, setSelectedStateFilter] = useState<string>('ALL');

  // Review form state
  const [authorName, setAuthorName] = useState('');
  const [stateUf, setStateUf] = useState('SP');
  const [city, setCity] = useState('');
  const [projectTitle, setProjectTitle] = useState('Projetos em Geral');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    fetchPublicReviews()
      .then((list) => {
        if (active) setCommunityReviews(list);
      })
      .catch(() => {
        // Keep featured reviews visible if network fails
      });
    return () => {
      active = false;
    };
  }, []);

  const allReviews = useMemo(
    () => [...communityReviews, ...FEATURED_BRAZIL_REVIEWS],
    [communityReviews]
  );

  const availableStates = useMemo(() => {
    const set = new Set(allReviews.map((r) => r.state));
    return Array.from(set).sort();
  }, [allReviews]);

  const filteredReviews = useMemo(() => {
    if (selectedStateFilter === 'ALL') return allReviews;
    return allReviews.filter((r) => r.state === selectedStateFilter);
  }, [allReviews, selectedStateFilter]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanName = authorName.trim();
    const cleanComment = comment.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Informe seu nome para publicar o comentário.');
      return;
    }
    if (cleanComment.length < 5) {
      setErrorMsg('Escreva um comentário com pelo menos 5 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitProjectReview({
        authorName: cleanName,
        state: stateUf,
        city: city.trim(),
        projectTitle,
        rating,
        comment: cleanComment,
      });
      setCommunityReviews((prev) => [created, ...prev]);
      setSelectedStateFilter('ALL');
      setAuthorName('');
      setCity('');
      setComment('');
      setRating(5);
      setSuccessMsg('Comentário publicado com sucesso nas avaliações!');
      window.setTimeout(() => setSuccessMsg(''), 4000);
    } catch {
      setErrorMsg('Não foi possível salvar seu comentário agora. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="historia-avaliacoes"
      className="space-y-8 rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-5 sm:p-7"
    >
      {/* Part 1: Our Story */}
      <div className="grid grid-cols-1 gap-6 border-b border-zinc-800/80 pb-7 lg:grid-cols-12 lg:items-start">
        <div className="space-y-2 lg:col-span-4">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
            <BookHeart className="h-4 w-4" />
            <span>Nossa História</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
            De Macapá para projetos em todo o Brasil
          </h2>
        </div>

        <div className="space-y-3 text-sm leading-relaxed text-zinc-300 lg:col-span-8">
          <p>
            A jornada liderada por <strong className="text-white">Raimundo Netto</strong> nasceu da
            vontade de transformar ideias reais em sistemas rápidos, bonitos e fáceis de usar no dia
            a dia. Começando com projetos independentes no Amapá, cada entrega foi pensada para
            resolver problemas práticos: desde plataformas de inteligência artificial e experiências
            3D interativas até portais institucionais, sistemas financeiros e captação direta de
            clientes locais.
          </p>
          <p>
            Hoje, nossos projetos atendem empreendedores, profissionais liberais e organizações em
            diversos estados brasileiros, sempre com atendimento humano direto, transparência no
            desenvolvimento e foco total em gerar resultado e novas oportunidades para quem confia
            no nosso trabalho.
          </p>
        </div>
      </div>

      {/* Part 2: Brazilian States Reviews + Leave Comment */}
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-emerald-400">
              Avaliações pelos Estados Brasileiros
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              Quem conhece os projetos recomenda
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedStateFilter('ALL')}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedStateFilter === 'ALL'
                  ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Todos ({allReviews.length})
            </button>
            {availableStates.map((uf) => (
              <button
                key={`uf-filter-${uf}`}
                type="button"
                onClick={() => setSelectedStateFilter(uf)}
                className={`rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedStateFilter === uf
                    ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {uf}
              </button>
            ))}
          </div>
        </div>

        {/* Reviews Scrollable Box */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/35 p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-2 text-xs text-zinc-400">
            <span>
              Mostrando <strong className="text-zinc-200 tabular-nums">{filteredReviews.length}</strong>{' '}
              {filteredReviews.length === 1 ? 'avaliação' : 'avaliações'}
            </span>
            <span>Role para ver mais comentários</span>
          </div>

          <div className="reviews-scrollbar max-h-[380px] overflow-y-auto pr-2">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredReviews.map((review) => (
                <article
                  key={review.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5 text-amber-400" aria-label={`Nota ${review.rating} de 5`}>
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-emerald-400">
                        {review.projectTitle}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-zinc-200">
                      “{review.comment}”
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-zinc-800/70 pt-2.5 text-xs">
                    <span className="font-semibold text-white truncate">
                      {review.authorName}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 whitespace-nowrap shrink-0">
                      <MapPin className="h-3 w-3 text-emerald-400" />
                      {review.city ? `${review.city} · ${review.state}` : review.state}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>

        {/* Leave Your Comment Form */}
        <form
          onSubmit={handleSubmitReview}
          className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-emerald-400" />
              <h4 className="font-display text-base font-semibold text-white">
                Deixe seu comentário nessas avaliações
              </h4>
            </div>

            {/* Interactive Star Rating */}
            <div className="flex items-center gap-1">
              <span className="mr-1.5 text-xs text-zinc-400">Sua nota:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={`rate-${star}`}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-0.5 transition-transform hover:scale-110"
                  aria-label={`Dar nota ${star} estrelas`}
                >
                  <Star
                    className={`h-4 w-4 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-zinc-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Seu nome
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Ex: Maria Oliveira"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Seu estado (Brasil)
              </label>
              <select
                value={stateUf}
                onChange={(e) => setStateUf(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              >
                {BRAZIL_STATES.map((st) => (
                  <option key={st.uf} value={st.uf}>
                    {st.name} ({st.uf})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Cidade (opcional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex: Campinas"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Projeto avaliado
              </label>
              <select
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="Projetos em Geral">Projetos em Geral</option>
                {visibleProjects.map((proj) => (
                  <option key={`rev-proj-${proj.id}`} value={proj.title}>
                    {proj.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Seu comentário
              </label>
              <textarea
                required
                rows={2}
                maxLength={400}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Escreva o que você achou do projeto ou da experiência na página..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-100 px-5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? 'Publicando...' : 'Publicar Comentário'}
            </button>
          </div>

          {errorMsg && <p className="text-xs font-medium text-rose-400">{errorMsg}</p>}
          {successMsg && <p className="text-xs font-medium text-emerald-400">{successMsg}</p>}
        </form>
      </div>
    </section>
  );
};
