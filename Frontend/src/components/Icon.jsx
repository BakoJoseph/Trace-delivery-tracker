import {
  FiBell, FiBookOpen, FiBox, FiCalendar, FiCheck, FiChevronDown, FiCoffee,
  FiCrosshair, FiEye, FiEyeOff, FiGlobe, FiHeadphones, FiHelpCircle, FiLock, FiMail, FiMapPin, FiMoreHorizontal, FiNavigation,
  FiPackage, FiRefreshCw, FiSearch, FiSettings, FiTrendingUp, FiTruck, FiUser,
} from 'react-icons/fi'
import { HiOutlineViewGrid } from 'react-icons/hi'
import { SiDevelopmentcontainers } from 'react-icons/si'
import { MdOutlineDarkMode } from 'react-icons/md'
import { CiLight } from 'react-icons/ci'
import { RxCaretLeft, RxCaretRight } from 'react-icons/rx'
import { HiOutlineLogout } from 'react-icons/hi'
import { MdTrackChanges } from 'react-icons/md'
import { RiRefreshLine } from 'react-icons/ri'
import { HiMiniLink, HiMiniLinkSlash } from 'react-icons/hi2'
import { IoCalendarNumber } from 'react-icons/io5'
import { FcGoogle } from 'react-icons/fc'

const iconSet = {
  back: RxCaretLeft,
  arrow: RxCaretRight,
  bell: FiBell,
  book: FiBookOpen,
  box: FiBox,
  check: FiCheck,
  calendar: IoCalendarNumber,
  chevronDown: FiChevronDown,
  coffee: FiCoffee,
  locate: FiCrosshair,
  grid: HiOutlineViewGrid,
  shipments: SiDevelopmentcontainers,
  dark: MdOutlineDarkMode,
  light: CiLight,
  eye: FiEye,
  eyeOff: FiEyeOff,
  mail: FiMail,
  lock: FiLock,
  logout: HiOutlineLogout,
  trackChanges: MdTrackChanges,
  refreshLine: RiRefreshLine,
  link: HiMiniLink,
  linkSlash: HiMiniLinkSlash,
  headphones: FiHeadphones,
  globe: FiGlobe,
  google: FcGoogle,
  help: FiHelpCircle,
  more: FiMoreHorizontal,
  navigation: FiNavigation,
  package: FiPackage,
  pin: FiMapPin,
  refresh: FiRefreshCw,
  search: FiSearch,
  settings: FiSettings,
  trending: FiTrendingUp,
  truck: FiTruck,
  user: FiUser,
}

export default function Icon({ name, size = 18, ...props }) {
  const Component = iconSet[name] || FiPackage
  return <Component size={size} aria-hidden="true" {...props}/>
}
