import { useRef, useState, type ChangeEvent } from 'react';
import { ImageSquare, Plus, Trash } from 'phosphor-react';
import type { CampaignImageDto, CampaignImageKind } from '@octap/internal-sdk';
import { Button, ConfirmDialog, notify } from '@octap/shared/components';
import { t } from '@octap/shared/i18n';
import {
  campaignMessage,
  MAX_DETAIL_PICTURES,
  pictureProblem,
  picturesEditable,
  PICTURE_TYPES,
  type Campaign,
} from '../domain/campaigns';
import { useAddCampaignImage, usePictureSrc, useRemoveCampaignImage } from '../hooks/useCampaigns';

/**
 * The campaign's cover and detail pictures, which the store's website and the member app show with
 * it. Adding and removing them as `picturesEditable` allows.
 */
export function CampaignPictures({ campaign, owner }: { campaign: Campaign; owner: boolean }) {
  const editable = picturesEditable(campaign, owner);
  const add = useAddCampaignImage(campaign.id);
  const remove = useRemoveCampaignImage(campaign.id);
  const src = usePictureSrc();
  const coverInput = useRef<HTMLInputElement>(null);
  const detailInput = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState<CampaignImageDto | null>(null);
  const busy = add.isPending || remove.isPending;
  const full = campaign.images.length >= MAX_DETAIL_PICTURES;

  if (!editable && !campaign.coverImage && campaign.images.length === 0) return null;

  const send = async (kind: CampaignImageKind, event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    // Details one after the other, so they keep the order they were picked in.
    const room = kind === 'COVER' ? 1 : MAX_DETAIL_PICTURES - campaign.images.length;
    for (const file of files.slice(0, room)) {
      const problem = pictureProblem(file);
      if (problem) {
        notify.error(new Error(problem), t('campaigns.campaignPictures.couldNotUpload'));
        continue;
      }
      try {
        await add.mutateAsync({ kind, file });
      } catch (error) {
        notify.error(
          new Error(campaignMessage(error)),
          t('campaigns.campaignPictures.couldNotUpload'),
        );
        return;
      }
    }
    if (files.length > room)
      notify.error(
        new Error(t('campaigns.campaignPictures.atMostDetails', { n: MAX_DETAIL_PICTURES })),
        t('campaigns.campaignPictures.someNotAdded'),
      );
  };

  return (
    <section
      className="mb-4 flex flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-5"
      aria-labelledby="campaign-pictures"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="campaign-pictures" className="font-semibold">
            {t('campaigns.campaignPictures.title')}
          </h2>
          <p className="text-sm opacity-60">{t('campaigns.campaignPictures.hint')}</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t('campaigns.campaignPictures.cover')}</p>
          {campaign.coverImage ? (
            <Picture
              image={campaign.coverImage}
              src={src(campaign.coverImage.url)}
              alt={t('campaigns.campaignPictures.coverOf', { name: campaign.name })}
              className="aspect-video"
              onRemove={editable ? () => setRemoving(campaign.coverImage) : undefined}
              busy={busy}
            />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-box border border-dashed border-base-300 text-base-content/40">
              <ImageSquare size={32} aria-hidden />
            </div>
          )}
          {editable && (
            <>
              <input
                ref={coverInput}
                type="file"
                accept={PICTURE_TYPES.join(',')}
                className="hidden"
                onChange={(event) => void send('COVER', event)}
              />
              <Button
                className="btn-outline btn-sm self-start"
                disabled={busy}
                onClick={() => coverInput.current?.click()}
              >
                {campaign.coverImage
                  ? t('campaigns.campaignPictures.replaceCover')
                  : t('campaigns.campaignPictures.addCover')}
              </Button>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2 md:col-span-2">
          <p className="text-sm font-medium">
            {t('campaigns.campaignPictures.details', {
              n: campaign.images.length,
              max: MAX_DETAIL_PICTURES,
            })}
          </p>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {campaign.images.map((image, index) => (
              <li key={image.id}>
                <Picture
                  image={image}
                  src={src(image.url)}
                  alt={t('campaigns.campaignPictures.pictureNOf', {
                    n: index + 1,
                    name: campaign.name,
                  })}
                  className="aspect-square"
                  onRemove={editable ? () => setRemoving(image) : undefined}
                  busy={busy}
                />
              </li>
            ))}
            {editable && !full && (
              <li>
                <input
                  ref={detailInput}
                  type="file"
                  multiple
                  accept={PICTURE_TYPES.join(',')}
                  className="hidden"
                  onChange={(event) => void send('DETAIL', event)}
                />
                <button
                  type="button"
                  className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-box border border-dashed border-base-300 text-sm opacity-70 transition-colors hover:border-primary hover:opacity-100 disabled:opacity-40"
                  disabled={busy}
                  onClick={() => detailInput.current?.click()}
                >
                  <Plus size={20} aria-hidden />
                  {t('campaigns.campaignPictures.addPictures')}
                </button>
              </li>
            )}
          </ul>
          {!editable && campaign.images.length === 0 && (
            <p className="text-sm opacity-60">{t('campaigns.campaignPictures.noDetails')}</p>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!removing}
        title={
          removing?.kind === 'COVER'
            ? t('campaigns.campaignPictures.removeCoverTitle')
            : t('campaigns.campaignPictures.removePictureTitle')
        }
        description={t('campaigns.campaignPictures.removeDescription')}
        confirmLabel={t('campaigns.campaignPictures.remove')}
        tone="error"
        loading={remove.isPending}
        onOpenChange={(next) => !next && setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(removing.id, {
            onSettled: () => setRemoving(null),
            onError: (error) =>
              notify.error(
                new Error(campaignMessage(error)),
                t('campaigns.campaignPictures.couldNotRemove'),
              ),
          })
        }
      />
    </section>
  );
}

function Picture({
  image,
  src,
  alt,
  className,
  onRemove,
  busy,
}: {
  image: CampaignImageDto;
  src: string;
  alt: string;
  className: string;
  onRemove?: () => void;
  busy: boolean;
}) {
  return (
    <div
      className={`group relative overflow-hidden rounded-box border border-base-300 ${className}`}
    >
      <a href={src} target="_blank" rel="noreferrer">
        <img src={src} alt={alt} loading="lazy" className="size-full object-cover" />
      </a>
      {onRemove && (
        <button
          type="button"
          className="btn btn-circle btn-xs absolute top-2 right-2 opacity-90 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
          aria-label={
            image.kind === 'COVER'
              ? t('campaigns.campaignPictures.removeCoverTitle')
              : t('campaigns.campaignPictures.removePictureTitle')
          }
          disabled={busy}
          onClick={onRemove}
        >
          <Trash size={14} aria-hidden />
        </button>
      )}
    </div>
  );
}
