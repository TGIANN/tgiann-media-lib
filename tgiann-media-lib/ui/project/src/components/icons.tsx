import type { CSSProperties, MouseEventHandler, ReactElement } from "react";
import { config, type IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faHouse,
  faUsers,
  faVideo,
  faDoorOpen,
  faPersonWalkingArrowRight,
  faDoorClosed,
  faTree,
  faShower,
  faLightbulb,
  faCouch,
  faCompress,
  faCircleNotch,
  faCloudArrowUp,
  faChartSimple,
  faKey,
  faLock,
  faLockOpen,
  faTrash,
  faTrashCan,
  faPlus,
  faMinus,
  faXmark,
  faCheck,
  faMagnifyingGlass,
  faLocationDot,
  faMapPin,
  faGear,
  faStar,
  faClock,
  faCoins,
  faSackDollar,
  faGem,
  faCreditCard,
  faMoneyBillWave,
  faMoneyBill,
  faBuildingColumns,
  faCube,
  faDollarSign,
  faShieldHalved,
  faBell,
  faBoxArchive,
  faWarehouse,
  faHouseSignal,
  faCamera,
  faImage,
  faArrowLeft,
  faArrowRight,
  faArrowUp,
  faArrowDown,
  faRotate,
  faArrowsUpDownLeftRight,
  faRightFromBracket,
  faRightToBracket,
  faPen,
  faCrown,
  faUserPlus,
  faUserMinus,
  faUser,
  faCircleInfo,
  faTriangleExclamation,
  faCircleExclamation,
  faCircleCheck,
  faFileSignature,
  faFileContract,
  faHandshake,
  faBuilding,
  faBuildingUser,
  faLayerGroup,
  faSliders,
  faEye,
  faEyeSlash,
  faMoon,
  faSun,
  faPowerOff,
  faCar,
  faFilter,
  faSort,
  faHeart,
  faClockRotateLeft,
  faChevronLeft,
  faChevronRight,
  faChevronUp,
  faChevronDown,
  faCaretUp,
  faCaretDown,
  faTableCellsLarge,
  faComputerMouse,
  faDeleteLeft,
  faBox,
  faBoxOpen,
  faHouseUser,
  faHouseChimney,
  faPalette,
  faHandPointer,
  faList,
  faStore,
  faTag,
  faCircle,
  faExpand,
  faMagnifyingGlassPlus,
  faArrowRotateLeft,
  faShirt,
  faCartShopping,
  faSpinner,
  faKeyboard,
  faLocationCrosshairs,
  faMap,
  faRoute,
  faWallet,
  faDiamond,
  faCameraRetro,
  faImages,
  faServer,
  faFolderOpen,
  faComments,
} from "@fortawesome/free-solid-svg-icons";

// FA stylesheet stays out: unlayered, it would beat Tailwind size utilities (base rules live in index.css)
config.autoAddCss = false;

export interface IconProps {
  className?: string;
  style?: CSSProperties;
  onClick?: MouseEventHandler<SVGSVGElement>;
  spin?: boolean;
}

export type IconComponent = (props: IconProps) => ReactElement;

/** Wraps one named FA definition; only imported definitions end up in the bundle */
export function makeIcon(icon: IconDefinition): IconComponent {
  return function Icon({ className, style, onClick, spin }: IconProps) {
    return <FontAwesomeIcon icon={icon} className={className} style={style as Record<string, never>} onClick={onClick} spin={spin} />;
  };
}

export const HouseIcon = makeIcon(faHouse);
export const UsersIcon = makeIcon(faUsers);
export const VideoIcon = makeIcon(faVideo);
export const DoorOpenIcon = makeIcon(faDoorOpen);
export const PersonWalkingArrowRightIcon = makeIcon(faPersonWalkingArrowRight);
export const DoorClosedIcon = makeIcon(faDoorClosed);
export const LightbulbIcon = makeIcon(faLightbulb);
export const CouchIcon = makeIcon(faCouch);
export const KeyIcon = makeIcon(faKey);
export const LockIcon = makeIcon(faLock);
export const LockOpenIcon = makeIcon(faLockOpen);
export const TrashIcon = makeIcon(faTrash);
export const TrashCanIcon = makeIcon(faTrashCan);
export const PlusIcon = makeIcon(faPlus);
export const MinusIcon = makeIcon(faMinus);
export const XmarkIcon = makeIcon(faXmark);
export const CheckIcon = makeIcon(faCheck);
export const CircleNotchIcon = makeIcon(faCircleNotch);
export const CloudArrowUpIcon = makeIcon(faCloudArrowUp);
export const ChartSimpleIcon = makeIcon(faChartSimple);
export const CommentsIcon = makeIcon(faComments);
export const MagnifyingGlassIcon = makeIcon(faMagnifyingGlass);
export const LocationDotIcon = makeIcon(faLocationDot);
export const MapPinIcon = makeIcon(faMapPin);
export const GearIcon = makeIcon(faGear);
export const StarIcon = makeIcon(faStar);
export const ClockIcon = makeIcon(faClock);
export const CoinsIcon = makeIcon(faCoins);
export const CubeIcon = makeIcon(faCube);
export const DollarSignIcon = makeIcon(faDollarSign);
export const ShieldHalvedIcon = makeIcon(faShieldHalved);
export const BellIcon = makeIcon(faBell);
export const BoxArchiveIcon = makeIcon(faBoxArchive);
export const WarehouseIcon = makeIcon(faWarehouse);
export const HouseSignalIcon = makeIcon(faHouseSignal);
export const CameraIcon = makeIcon(faCamera);
export const ImageIcon = makeIcon(faImage);
export const ArrowLeftIcon = makeIcon(faArrowLeft);
export const ArrowRightIcon = makeIcon(faArrowRight);
export const ArrowUpIcon = makeIcon(faArrowUp);
export const ArrowDownIcon = makeIcon(faArrowDown);
export const RotateIcon = makeIcon(faRotate);
export const ArrowsUpDownLeftRightIcon = makeIcon(faArrowsUpDownLeftRight);
export const RightFromBracketIcon = makeIcon(faRightFromBracket);
export const RightToBracketIcon = makeIcon(faRightToBracket);
export const PenIcon = makeIcon(faPen);
export const CrownIcon = makeIcon(faCrown);
export const UserPlusIcon = makeIcon(faUserPlus);
export const UserMinusIcon = makeIcon(faUserMinus);
export const UserIcon = makeIcon(faUser);
export const CircleInfoIcon = makeIcon(faCircleInfo);
export const TriangleExclamationIcon = makeIcon(faTriangleExclamation);
export const CircleExclamationIcon = makeIcon(faCircleExclamation);
export const CircleCheckIcon = makeIcon(faCircleCheck);
export const FileSignatureIcon = makeIcon(faFileSignature);
export const FileContractIcon = makeIcon(faFileContract);
export const HandshakeIcon = makeIcon(faHandshake);
export const BuildingIcon = makeIcon(faBuilding);
export const BuildingUserIcon = makeIcon(faBuildingUser);
export const LayerGroupIcon = makeIcon(faLayerGroup);
export const SlidersIcon = makeIcon(faSliders);
export const EyeIcon = makeIcon(faEye);
export const EyeSlashIcon = makeIcon(faEyeSlash);
export const MoonIcon = makeIcon(faMoon);
export const SunIcon = makeIcon(faSun);
export const PowerOffIcon = makeIcon(faPowerOff);
export const CarIcon = makeIcon(faCar);
export const FilterIcon = makeIcon(faFilter);
export const SortIcon = makeIcon(faSort);
export const HeartIcon = makeIcon(faHeart);
export const ClockRotateLeftIcon = makeIcon(faClockRotateLeft);
export const ChevronLeftIcon = makeIcon(faChevronLeft);
export const ChevronRightIcon = makeIcon(faChevronRight);
export const ChevronUpIcon = makeIcon(faChevronUp);
export const ChevronDownIcon = makeIcon(faChevronDown);
export const CaretUpIcon = makeIcon(faCaretUp);
export const CaretDownIcon = makeIcon(faCaretDown);
export const TableCellsLargeIcon = makeIcon(faTableCellsLarge);
export const ComputerMouseIcon = makeIcon(faComputerMouse);
export const DeleteLeftIcon = makeIcon(faDeleteLeft);
export const BoxIcon = makeIcon(faBox);
export const BoxOpenIcon = makeIcon(faBoxOpen);
export const HouseUserIcon = makeIcon(faHouseUser);
export const HouseChimneyIcon = makeIcon(faHouseChimney);
export const PaletteIcon = makeIcon(faPalette);
export const HandPointerIcon = makeIcon(faHandPointer);
export const ListIcon = makeIcon(faList);
export const StoreIcon = makeIcon(faStore);
export const TagIcon = makeIcon(faTag);
export const CircleIcon = makeIcon(faCircle);
export const ExpandIcon = makeIcon(faExpand);
export const CompressIcon = makeIcon(faCompress);
export const MagnifyingGlassPlusIcon = makeIcon(faMagnifyingGlassPlus);
export const ArrowRotateLeftIcon = makeIcon(faArrowRotateLeft);
export const ShirtIcon = makeIcon(faShirt);
export const CartShoppingIcon = makeIcon(faCartShopping);
export const SpinnerIcon = makeIcon(faSpinner);
export const KeyboardIcon = makeIcon(faKeyboard);
export const LocationCrosshairsIcon = makeIcon(faLocationCrosshairs);
export const MapIcon = makeIcon(faMap);
export const RouteIcon = makeIcon(faRoute);
export const WalletIcon = makeIcon(faWallet);
export const DiamondIcon = makeIcon(faDiamond);
export const TreeIcon = makeIcon(faTree);
export const ShowerIcon = makeIcon(faShower);
export const SackDollarIcon = makeIcon(faSackDollar);
export const GemIcon = makeIcon(faGem);
export const CreditCardIcon = makeIcon(faCreditCard);
export const MoneyBillWaveIcon = makeIcon(faMoneyBillWave);
export const MoneyBillIcon = makeIcon(faMoneyBill);
export const BuildingColumnsIcon = makeIcon(faBuildingColumns);

/** Kebab FA names (config/catalog/upgrade `icon` strings) to components */
export const ICONS_BY_NAME: Record<string, IconComponent> = {
  "house": HouseIcon,
  "users": UsersIcon,
  "video": VideoIcon,
  "door-open": DoorOpenIcon,
  "door-closed": DoorClosedIcon,
  "lightbulb": LightbulbIcon,
  "couch": CouchIcon,
  "key": KeyIcon,
  "lock": LockIcon,
  "lock-open": LockOpenIcon,
  "trash": TrashIcon,
  "trash-can": TrashCanIcon,
  "plus": PlusIcon,
  "minus": MinusIcon,
  "xmark": XmarkIcon,
  "check": CheckIcon,
  "magnifying-glass": MagnifyingGlassIcon,
  "location-dot": LocationDotIcon,
  "map-pin": MapPinIcon,
  "gear": GearIcon,
  "star": StarIcon,
  "clock": ClockIcon,
  "coins": CoinsIcon,
  "dollar-sign": DollarSignIcon,
  "shield-halved": ShieldHalvedIcon,
  "bell": BellIcon,
  "box-archive": BoxArchiveIcon,
  "warehouse": WarehouseIcon,
  "house-signal": HouseSignalIcon,
  "camera": CameraIcon,
  "image": ImageIcon,
  "arrow-left": ArrowLeftIcon,
  "arrow-right": ArrowRightIcon,
  "arrow-up": ArrowUpIcon,
  "arrow-down": ArrowDownIcon,
  "rotate": RotateIcon,
  "arrows-up-down-left-right": ArrowsUpDownLeftRightIcon,
  "right-from-bracket": RightFromBracketIcon,
  "right-to-bracket": RightToBracketIcon,
  "pen": PenIcon,
  "crown": CrownIcon,
  "user-plus": UserPlusIcon,
  "user-minus": UserMinusIcon,
  "user": UserIcon,
  "circle-info": CircleInfoIcon,
  "triangle-exclamation": TriangleExclamationIcon,
  "circle-exclamation": CircleExclamationIcon,
  "circle-check": CircleCheckIcon,
  "file-signature": FileSignatureIcon,
  "file-contract": FileContractIcon,
  "handshake": HandshakeIcon,
  "building": BuildingIcon,
  "building-user": BuildingUserIcon,
  "layer-group": LayerGroupIcon,
  "sliders": SlidersIcon,
  "eye": EyeIcon,
  "eye-slash": EyeSlashIcon,
  "moon": MoonIcon,
  "sun": SunIcon,
  "power-off": PowerOffIcon,
  "car": CarIcon,
  "filter": FilterIcon,
  "sort": SortIcon,
  "heart": HeartIcon,
  "clock-rotate-left": ClockRotateLeftIcon,
  "chevron-left": ChevronLeftIcon,
  "chevron-right": ChevronRightIcon,
  "chevron-up": ChevronUpIcon,
  "chevron-down": ChevronDownIcon,
  "caret-up": CaretUpIcon,
  "caret-down": CaretDownIcon,
  "table-cells-large": TableCellsLargeIcon,
  "computer-mouse": ComputerMouseIcon,
  "delete-left": DeleteLeftIcon,
  "box": BoxIcon,
  "box-open": BoxOpenIcon,
  "house-user": HouseUserIcon,
  "house-chimney": HouseChimneyIcon,
  "palette": PaletteIcon,
  "hand-pointer": HandPointerIcon,
  "list": ListIcon,
  "store": StoreIcon,
  "tag": TagIcon,
  "circle": CircleIcon,
  "expand": ExpandIcon,
  "magnifying-glass-plus": MagnifyingGlassPlusIcon,
  "arrow-rotate-left": ArrowRotateLeftIcon,
  "shirt": ShirtIcon,
  "cart-shopping": CartShoppingIcon,
  "spinner": SpinnerIcon,
  "keyboard": KeyboardIcon,
  "location-crosshairs": LocationCrosshairsIcon,
  "map": MapIcon,
  "route": RouteIcon,
  "wallet": WalletIcon,
  "diamond": DiamondIcon,
  "tree": TreeIcon,
  "shower": ShowerIcon,
  "sack-dollar": SackDollarIcon,
  "gem": GemIcon,
  "credit-card": CreditCardIcon,
  "money-bill-wave": MoneyBillWaveIcon,
  "money-bill": MoneyBillIcon,
  "building-columns": BuildingColumnsIcon,
};

/** Resolves a config icon string ("fa-couch", "couch", "fas fa-couch") with a fallback */
export function iconByName(name: string | null | undefined, fallback: IconComponent = BoxIcon): IconComponent {
  if (!name) return fallback;
  const clean = name.trim().split(/\s+/).pop()!.replace(/^fa-/, "");
  return ICONS_BY_NAME[clean] ?? fallback;
}

export const CameraRetroIcon = makeIcon(faCameraRetro);
export const ImagesIcon = makeIcon(faImages);
export const ServerIcon = makeIcon(faServer);
export const FolderOpenIcon = makeIcon(faFolderOpen);
