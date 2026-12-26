import { useRef, type RefObject } from 'react';
import type { ExerciseView, Tile } from '@ppdk/shared-contracts';
import { TickIcon } from '../../shared-ui/icons';
import { useDragToTarget } from './useDragToTarget';

export interface TileFeedback {
  tileId: string;
  correct: boolean;
  /** Changes on every answer, so the same tile can react twice in a row. */
  key: number;
}

interface Props {
  view: ExerciseView;
  hintVisible: boolean;
  feedback: TileFeedback | null;
  locked: boolean;
  onAnswer: (tileId: string, touchedAt: number) => void;
}

/** Draws any ExerciseView. A plug-in decides what is asked, never how it looks. */
export function ExerciseCanvas({ view, hintVisible, feedback, locked, onAnswer }: Props) {
  const target = useRef<HTMLDivElement>(null);
  const tileProps = (tile: Tile) => ({
    tile,
    target,
    draggable: view.kind !== 'choose',
    hinted: hintVisible && view.hintTileIds.includes(tile.id),
    feedback: feedback?.tileId === tile.id ? feedback : null,
    locked,
    onAnswer,
  });
  const byId = (id: string) => view.tiles.find((tile) => tile.id === id)!;

  if (view.kind === 'choose') {
    return (
      <>
        {view.stage?.pictures && (
          <div className="stage">
            {view.stage.pictures.map((item, index) =>
              item ? <TileFace key={index} tile={item} alt={item.label} /> : <span key={index} className="stage-gap" role="img" aria-label="missing picture" />,
            )}
          </div>
        )}
        <div className="tiles">
          {view.tiles.map((tile) => (
            <AnswerTile key={tile.id} {...tileProps(tile)} />
          ))}
        </div>
      </>
    );
  }

  if (view.kind === 'collect') {
    return (
      <div className="collect">
        <div className="tiles tiles-loose">
          {view.tiles.map((tile, index) =>
            view.collectedTileIds.includes(tile.id) ? (
              <span key={tile.id} className="tile-gone" />
            ) : (
              <AnswerTile key={tile.id} {...tileProps(tile)} name={`${tile.label} ${index + 1}`} />
            ),
          )}
        </div>
        <div ref={target} className="container" role="img" aria-label={`${view.container.label} with ${view.collectedTileIds.length}`}>
          <div className="container-items">
            {view.collectedTileIds.map((id) => (
              <TileFace key={id} tile={byId(id)} alt="" />
            ))}
          </div>
          <img src={view.container.picture} alt="" className="container-picture" />
          <span className="container-count" key={view.collectedTileIds.length}>
            {view.collectedTileIds.length}
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div ref={target} className="order-slots">
        {view.tiles.map((_, index) => {
          const id = view.placedTileIds[index];
          return (
            <div key={index} className={id ? 'order-slot order-slot-filled' : 'order-slot'}>
              <span className="order-number">{index + 1}</span>
              {id && (
                <>
                  <TileFace tile={byId(id)} alt="" />
                  <span>{byId(id).label}</span>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="tiles">
        {view.tiles
          .filter((tile) => !view.placedTileIds.includes(tile.id))
          .map((tile) => (
            <AnswerTile key={tile.id} {...tileProps(tile)} />
          ))}
      </div>
    </>
  );
}

function TileFace({ tile, alt }: { tile: Pick<Tile, 'picture' | 'text'>; alt: string }) {
  if (tile.picture) return <img src={tile.picture} alt={alt} draggable={false} />;
  return <span className="tile-text">{tile.text}</span>;
}

interface AnswerTileProps {
  tile: Tile;
  name?: string;
  target: RefObject<HTMLElement | null>;
  draggable: boolean;
  hinted: boolean;
  feedback: TileFeedback | null;
  locked: boolean;
  onAnswer: (tileId: string, touchedAt: number) => void;
}

function AnswerTile({ tile, name, target, draggable, hinted, feedback, locked, onAnswer }: AnswerTileProps) {
  const drag = useDragToTarget(target, (touchedAt) => onAnswer(tile.id, touchedAt));
  const state = feedback ? (feedback.correct ? 'tile-right' : 'tile-again') : '';
  return (
    <button
      type="button"
      className={`tile ${state} ${hinted ? 'tile-hint' : ''} ${draggable ? 'tile-drag' : ''}`}
      aria-label={name ?? tile.label}
      aria-disabled={locked}
      data-tile={tile.id}
      onClick={(event) => {
        if (!drag.wasDrag() && !locked) onAnswer(tile.id, event.timeStamp);
      }}
      {...(draggable && !locked ? drag.handlers : {})}
    >
      <span className="tile-face" key={feedback?.key}>
        <TileFace tile={tile} alt="" />
      </span>
      {!tile.hideLabel && <span className="tile-label">{tile.label}</span>}
      {feedback?.correct && (
        <span className="tile-tick">
          <TickIcon size={40} />
        </span>
      )}
    </button>
  );
}
