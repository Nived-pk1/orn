/** What "Export picture" was asked for (step 8.6 A2): a card, a family page or the map. */
import CardPicture, { type CardPictureProps } from './card-picture';
import FamilyPicture, { type FamilyPictureProps } from './family-picture';
import MapPicture, { type MapPictureProps } from './map-picture';

export type PictureRequest = ({ readonly kind: 'card' } & CardPictureProps) | ({ readonly kind: 'family' } & FamilyPictureProps) | ({ readonly kind: 'map' } & MapPictureProps);

export default function ExportHost(props: PictureRequest) {
  if (props.kind === 'card') return <CardPicture {...props} />;
  if (props.kind === 'family') return <FamilyPicture {...props} />;
  return <MapPicture {...props} />;
}
