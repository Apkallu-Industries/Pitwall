import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { createContext } from 'react';
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Button } from "@core/components/ui/button";
import { Textarea } from "@core/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { Slider } from "@core/components/ui/slider";
import { Badge } from "@core/components/ui/badge";
import { Gauge, Thermometer, Flag, Car, X, Loader2, Gamepad2, Sparkles, GraduationCap, FileText, RotateCcw, Rocket } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import { toast } from 'sonner';
import { HANDLING_ISSUES_LIST, HANDLING_PHASES } from './IssueDefinitions';
import IssueFrequencyTracker from './IssueFrequencyTracker';
import { useAdapterController } from '@/context/AdapterControllerContext.jsx';

// Game Assets
import accIcon from '@/assets/games/acc.png';
import acevoIcon from '@/assets/games/accevo.png';
import iracingIcon from '@/assets/games/iracing.png';
import lmuIcon from '@/assets/games/lmu.png';
import pmrIcon from '@/assets/games/PMR.png';
import rennsportIcon from '@/assets/games/rennsport.png';
import SetupWizard from './SetupWizard';
import SavedWorkPanel from './SavedWorkPanel';
import TacticalHandlingSelector from './TacticalHandlingSelector';
import SetupIntelligenceHub from './SetupIntelligenceHub';
import SetupViewerModal from './SetupViewerModal';
import { SetupArchetypeEngine } from '@/lib/setup-archetype-engine';
import { analyzeSetupFileLocally } from '@/lib/setupLocalAnalyzer';
import { COACHING_GOALS } from '../dashboard/CoachingGoalsPanel';
import { getDefaultSubjects } from '../dashboard/SetupSubjectsPanel';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@core/components/ui/dropdown-menu';
import { SearchableSelect } from '@core/components/ui/searchable-select';

const ACEVO_ROAD_CARS = [
  'Abarth 695 Biposto',
  'Alfa Romeo Giulia GTAm',
  'Alfa Romeo Junior Elettrica Veloce',
  'Alfa Romeo 75 Turbo Evoluzione',
  'Alpine A110 S',
  'Alpine A290 concept',
  'Audi RS 3 Sportback',
  'Audi RS6 Avant',
  'BMW M4 CSL',
  'BMW M3 CSL (E46)',
  'Chevrolet Camaro ZL1',
  'Ferrari 296 GTB',
  'Ferrari Daytona SP3',
  'Ford Escort RS Cosworth',
  'Honda S2000',
  'Honda NSX-R (NA1)',
  'Hyundai i30 N',
  'Hyundai i20 N',
  'Hyundai IONIQ 5 N',
  'Hyundai N Vision 74',
  'Lamborghini Huracán STO',
  'Lamborghini Huracán Super Trofeo Evo 2',
  'Lancia Delta HF Integrale Evo 2',
  'Lotus Emira',
  'Lotus Exige V6 Cup',
  'Mazda MX-5 (NA)',
  'Mazda MX-5 Cup (ND)',
  'McLaren 765LT',
  'Mercedes-Benz AMG GT',
  'Mercedes-Benz AMG GT2',
  'Mercedes-Benz 190E 2.5-16 Evo II',
  'Mini Cooper S Mk6',
  'Morgan Super 3',
  'Peugeot 205 T16',
  'Porsche 911 GT3 RS (992)',
  'Porsche 911 Turbo 3.6 (964)',
  'Porsche 718 Cayman GT4 RS',
  'Renault 5 GT Turbo',
  'Toyota GR86',
  'Toyota Supra RZ (A80)',
  'Volkswagen Golf Mk8 GTI Clubsport',
  'Volkswagen Golf Mk1 GTI',
];

const ACEVO_RACING_CARS = [
  'BMW M2 CS Racing',
  'BMW M4 GT3 Evo',
  'Dallara Stradale',
  'Ferrari F40 LM',
  'Ferrari F2004',
  'Ferrari 488 Challenge Evo',
  'Maserati GT2 (MC20 GT2)',
  'Mercedes-AMG GT2',
  'Porsche 911 GT3 R',
];

const PMR_CARS = {
  'LMDh/LMH': [
    'Acura ARX-06 2023',
    'Alpine A424 Beta 2024',
    'Aston Martin Valkyrie Hypercar 2025',
    'BMW M Hybrid V8 2023',
    'Cadillac V-Series.R 2023',
    'Lamborghini SC63 2024',
    'Peugeot 9X8 2024',
    'Porsche 963 2023',
    'Toyota GR010 Hybrid 2023',
  ],
  'LMP/LMP900': [
    'Audi R8 LMP900 2002',
    'BMW V12 LMR 1999',
    'Cadillac Northstar LMP-02 2002',
    'Panoz LMP-1 Roadster-S 1999',
  ],
  'Group C': [
    'Jaguar XJR-9 1989',
    'Mazda 787B 1991',
    'Mercedes-Benz Sauber C9 1990',
    'Nissan R89C 1989',
    'Porsche 962C 1988',
  ],
  'GT1': [
    'Lotus Elise GT1',
    'Mercedes-Benz CLK GTR',
    'Nissan R390 GT1',
    'Porsche 911 GT1-98',
    'Panoz Esperante GTR-1',
    'Toyota GT-One',
  ],
  'GT3': [
    'Acura NSX GT3 Evo 2022',
    'Aston Martin Vantage GT3 2022',
    'Aston Martin Vantage GT3 Evo 2024',
    'Audi R8 LMS GT3 Evo 2 2022',
    'BMW M4 GT3 Evo 2025',
    'Chevrolet Corvette Z06 GT3.R 2023',
    'Ford Mustang GT3 2023',
    'Lamborghini Huracán GT3 EVO2 2022',
    'Mercedes-AMG GT3 2020',
    'Porsche 911 GT3 R (992.1) 2023',
  ],
  'GT4': [
    'Alpine A110 GT4 2020',
    'Aston Martin Vantage GT4 2022',
    'Audi R8 GT4 2020',
    'BMW M4 GT4 Evo 2025',
    'Chevrolet Camaro ZL-1 GT4 R 2017',
    'Ford Mustang GT4 2024',
    'Mercedes-AMG GT4 2020',
    'Nissan Z GT4 2023',
    'Porsche 718 Cayman GT4 Clubsport 2020',
    'Toyota GR Supra GT4 Evo 2023',
  ],
  'GTE': [
    'Aston Martin Vantage GTE 2020',
    'BMW M8 GTE 2020',
    'Chevrolet Corvette C7.R 2017',
    'Chevrolet Corvette C8.R 2020',
    'Dodge SRT Viper GTS-R',
    'Ford GT LM GTE 2020',
    'Porsche 911 RSR GTE 2020',
  ],
  'N-GT Class': [
    'BMW M3 GTR E46 2004',
    'Dodge Viper Competition Coupe 2004',
    'Gillet Vertigo 2004',
    'Marcos Mantara LM600 2004',
    'Morgan Aero8 GT(N) 2004',
    'Mosler MT900R 2004',
    'Porsche 911 996 GT3 RSR 2004',
    'TVR T400R 2004',
  ],
  'GT (FIA GT)': [
    'Aston Martin DBR9',
    'Chevrolet Corvette C5-R',
    'Chevrolet Corvette C6.R 2005',
    'Chrysler Viper GTS-R 2003',
    'Lamborghini Murciélago R-GT',
    'Lister Storm',
    'Maserati MC12 GT-R',
    'Saleen S7-R',
  ],
  'Porsche Cup': [
    'Porsche 911 GT3 Cup (992) 2024',
    'Porsche Carrera Cup (964) 1990',
  ],
  'Group 5': [
    'BMW 320 Turbo Group 5 1978',
    'Ford Capri Zakspeed Group 5 1980',
    'Nissan 280ZX IMSA GTX 1982',
    'Nissan Skyline Super Silhouette 1982',
    'Porsche 935/80 1979',
  ],
  'IMSA GTO': [
    'Audi 90 quattro IMSA GTO 1989',
    'Chevrolet Camaro Z28 IMSA GTO 1989',
    'Mazda RX-7 IMSA GTO 1989',
    'Nissan 300ZX Turbo GTO 1989',
    'Roush Mercury Cougar XR-7 1989',
  ],
  'Historic GT/Sports Cars': [
    'Lola T70 Mk3B GT 1970',
    'Porsche 917K 1970',
  ],
  'One-Make Series': [
    'Mazda MX-5 Cup (ND) 2017',
  ],
  'Track Day': [
    'Praga Bohema',
  ],
};

const ACC_CARS = {
  'GT3': [
    'Aston Martin V12 Vantage GT3 2013',
    'Aston Martin V8 Vantage GT3 2019',
    'Audi R8 LMS GT3 2015',
    'Audi R8 LMS Evo GT3 2019',
    'Audi R8 LMS Evo II GT3 2022',
    'Bentley Continental GT3 2015',
    'Bentley Continental GT3 2018',
    'BMW M6 GT3 2017',
    'BMW M4 GT3 2021',
    'Emil Frey Jaguar GT3 2012',
    'Ferrari 488 GT3 2018',
    'Ferrari 488 EVO GT3 2020',
    'Ferrari 296 GT3 2023',
    'Honda NSX GT3 2017',
    'Honda NSX Evo GT3 2019',
    'Lamborghini Huracan GT3 2015',
    'Lamborghini Huracan Evo GT3 2019',
    'Lamborghini Huracan EVO2 GT3 2023',
    'Lexus RC F GT3 2016',
    'McLaren 650S GT3 2015',
    'McLaren 720S GT3 2019',
    'McLaren 720s Evo GT3 2023',
    'Mercedes AMG GT3 2015',
    'Mercedes AMG Evo GT3 2020',
    'Nissan GTR Nismo GT3 2015',
    'Nissan GTR Nismo GT3 2018',
    'Porsche 911 GT3 R 2018',
    'Porsche 911 II GT3R 2019',
    'Porsche 992 GT3R 2023',
    'Reiter Engineering R-EX GT3 2017',
  ],
  'GT4': [
    'Alpine A110 2018',
    'AMR V8 Vantage 2018',
    'Audi R8 LMS 2018',
    'BMW M4 2018',
    'Chevrolet Camaro R 2017',
    'Ginetta G55 2012',
    'KTM X-Bow 2016',
    'Maserati Granturismo MC 2016',
    'McLaren 570S 2016',
    'Mercedes AMG 2016',
    'Porsche 718 Cayman GT4 Clubsport 2019',
  ],
  'GT2': [
    'Audi R8 LMS GT2',
    'KTM X-Bow GT2',
    'Maserati MC20 GT2',
    'Mercedes-AMG GT2',
    'Porsche 991 II GT2 RS CS Evo',
    'Porsche 935 GT2',
  ],
  'GTC': [
    'Ferrari 488 Challenge Evo 2020',
    'Lamborghini Huracan Super Trofeo 2015',
    'Lamborghini Huracan Super Trofeo Evo 2 2021',
    'Porsche 911 II GT3 Cup 2017',
    'Porsche 911 GT3 Cup (992) 2021',
  ],
  'TCX': [
    'BMW M2 CS 2020',
  ],
};

const LMU_CARS = {
  'Hypercar Class (LMH/LMDh)': [
    'Alpine A424',
    'Aston Martin Valkyrie AMR LMH',
    'BMW M Hybrid V8',
    'Cadillac V-Series.R',
    'Ferrari 499P',
    'Glickenhaus 007 LMH',
    'Isotta Fraschini Tipo 6-C',
    'Lamborghini SC63',
    'Peugeot 9X8 2023',
    'Peugeot 9X8 2024',
    'Porsche 963',
    'Toyota GR010 Hybrid',
    'Vanwall Vandervell 680',
  ],
  'LMP2 Class': [
    'Oreca 07 Gibson',
  ],
  'LMGT3 Class': [
    'Aston Martin Vantage LMGT3',
    'BMW M4 LMGT3 Evo',
    'Chevrolet Corvette Z06 GT3.R',
    'Ferrari 296 LMGT3',
    'Ford Mustang LMGT3',
    'Lamborghini Huracan Evo LMGT3',
    'Lexus RC F LMGT3',
    'McLaren 720S LMGT3 Evo',
    'Porsche 911 LMGT3 R',
  ],
};

const IRACING_CARS = {
  'NASCAR': [
    'NASCAR Truck Series Chevrolet Silverado',
    'NASCAR Truck Series Ford F150',
    'NASCAR Truck Series Toyota Tundra TRD Pro',
    'NASCAR Xfinity Chevrolet Camaro',
    'NASCAR Xfinity Ford Mustang',
    'NASCAR Xfinity Toyota Supra',
    'NASCAR Cup Series Chevrolet Camaro ZL1',
    'NASCAR Cup Series Ford Fusion',
    'NASCAR Cup Series Ford Mustang',
    'NASCAR Cup Series Toyota Camry',
    'NASCAR Next Gen Chevrolet Camaro ZL1',
    'NASCAR Next Gen Ford Mustang',
    'NASCAR Next Gen Toyota Camry',
    'Whelen Tour Modified',
    'SK Modified',
    'JR Motorsports Street Stock',
    'Legends Ford \'34 Coupe',
    'Super Late Model',
    'NASCAR Late Model Stock',
    'NASCAR ARCA Menards Chevrolet Impala',
  ],
  'Open Wheel': [
    'Mercedes-AMG W13 F1',
    'Mercedes-AMG W12 F1',
    'McLaren MP4-30 F1',
    'Williams FW31 F1',
    'Indy Pro 2000',
    'Dallara iR-01',
    'Dallara iR05',
    'Dallara IR18',
    'Dallara DW12',
    'Formula Renault 2.0',
    'Formula Renault 3.5',
    'Formula Vee',
    'Dallara F3',
    'iRacing Formula iR-04',
    'Skip Barber Formula 2000',
    'USF 2000',
    'Pro Mazda',
    'Lotus 49',
    'Lotus 79',
    'C&R Racing Silver Crown',
    'Sprint Car',
  ],
  'GT Cars': [
    'Aston Martin DBR9 GT1',
    'Aston Martin Vantage GT4',
    'Audi R8 LMS GT3',
    'BMW M4 GT3',
    'BMW M4 GT4',
    'BMW M8 GTE',
    'BMW Z4 GT3',
    'Chevrolet Corvette C6.R',
    'Chevrolet Corvette C8.R',
    'Ferrari 488 GT3 Evo 2020',
    'Ferrari 488 GT3',
    'Ferrari 488 GTE',
    'Ford GT GT2',
    'Ford GT GT3',
    'Ford GT GTE',
    'Ford GT-R',
    'Lamborghini Huracan GT3 EVO',
    'McLaren MP4-12C GT3',
    'McLaren 570S GT4',
    'Mercedes-AMG GT3',
    'Mercedes-AMG GT3 2020',
    'Mercedes-AMG GT4',
    'Porsche 718 Cayman GT4 Clubsport',
    'Porsche 911 GT3 Cup',
    'Porsche 911 GT3 Cup (992)',
    'Porsche 911 GT3 R',
    'Porsche 911 RSR',
    'Porsche Mission R',
  ],
  'Prototype': [
    'Audi R18',
    'BMW M Hybrid V8',
    'Chevrolet Corvette C7 Daytona',
    'Dallara P217',
    'Honda Performance Development ARX 01c',
    'Nissan GTP ZX-T',
    'Porsche 919',
    'Radical SR8 V8',
    'Radical SR10',
    'Riley Mk XX Daytona',
    'SCCA Spec Racer Ford',
  ],
  'Road Racing - Other': [
    'Audi RS 3 LMS',
    'Audi 90 GTO',
    'Cadillac CTS-V',
    'Ford Mustang FR500S',
    'Global Mazda MX-5 Cup',
    'Mazda MX-5 Cup 2015',
    'Mazda MX-5 Roadster 2015',
    'Honda Civic Type R',
    'Hyundai Elantra N TC',
    'Hyundai Veloster',
    'Kia Optima',
    'Pontiac Solstice',
    'Ruf RT 12 R',
    'Stock Car Brasil Chevrolet Cruze',
    'Stock Car Brasil Toyota Corolla',
    'Supercars Ford Mustang GT',
    'Supercars Ford Falcon FG V8',
    'Supercars Holden ZB Commodore',
    'Toyota GR86',
    'Volkswagen Jetta TDI',
  ],
  'Dirt Track': [
    'Dirt 358 Small Block Modified',
    'Dirt Big Block Modified',
    'Dirt Midget',
    'Dirt Car 305',
    'Dirt Car 360',
    'Dirt Car 410',
    'Dirt Car Limited Late',
    'Dirt Car Pro Late',
    'Dirt Street Stock',
    'Dirt Legends Ford \'34 Coupe',
    'NASCAR Dirt Chevrolet Silverado',
    'NASCAR Dirt Toyota Tundra',
    'UMP Modified',
    'USAC 360 Sprint',
    'USAC 410 Sprint',
    'World of Outlaws Super Late',
  ],
  'Rallycross': [
    'Ford Fiesta RS WRC',
    'Subaru WRX STI',
    'Volkswagen Beetle',
  ],
  'Offroad': [
    'Lucas Oil Off Road Pro 2',
    'Lucas Oil Off Road Pro 2 Lite',
    'Lucas Oil Off Road Pro 4',
  ],
};

const ACEVO_TRACKS = [
  'Autodromo Internazionale Enzo e Dino Ferrari - Imola Grand Prix',
  'Brands Hatch - Grand Prix',
  'Brands Hatch - Indy',
  'Circuit de Spa-Francorchamps',
  'Circuit of the Americas - Grand Prix',
  'Circuit of the Americas - National',
  'Donington Park - Grand Prix',
  'Donington Park - National',
  'Fuji International Speedway - Grand Prix',
  'Fuji International Speedway - GP Short',
  'Laguna Seca',
  'Monza',
  'Mount Panorama - Bathurst',
  'Nürburgring - Grand Prix',
  'Nürburgring - Nordschleife 24H',
  'Nürburgring - Nordschleife Touristenfahrten',
  'Oulton Park - International',
  'Oulton Park - Foster',
  'Red Bull Ring',
  'Road Atlanta',
  'Suzuka - Grand Prix',
  'Suzuka - East',
  'Suzuka - West',
  'Watkins Glen International',
];

const PMR_TRACKS = [
  'Bathurst - Mount Panorama',
  'Daytona International Speedway - Road Course',
  'Donington Park - Grand Prix',
  'Donington Park - National',
  'Imola',
  'Interlagos',
  'Kyalami',
  'Lime Rock Park - Full',
  'Lime Rock Park - West Chicane',
  'Lime Rock Park - South Chicane',
  'Monza',
  'Mosport - Canadian Tire Motorsport Park',
  'Mid-Ohio - No Chicane',
  'Mid-Ohio - Chicane',
  'Nürburgring Nordschleife',
  'Nürburgring 24 Hours',
  'Nürburgring GP - Grand Prix',
  'Nürburgring GP - Sprint',
  'Red Bull Ring - Grand Prix',
  'Red Bull Ring - National',
  'Sebring International Raceway - Grand Prix',
  'Sebring International Raceway - Short',
  'Sebring International Raceway - Club',
  'Silverstone - Full',
  'Silverstone - Old Pit',
  'Silverstone - International',
  'Spa-Francorchamps',
  'Zolder',
];

const LMU_TRACKS = {
  'Base Game Tracks': [
    'Circuit de la Sarthe (Le Mans)',
    'Circuit de Spa-Francorchamps',
    'Autodromo Nazionale Monza',
    'Bahrain International Circuit',
    'Fuji Speedway',
    'Algarve International Circuit (Portimão)',
    'Sebring International Raceway',
  ],
  'DLC & 2024 Calendar': [
    'Autódromo Internacional Enzo e Dino Ferrari (Imola)',
    'Circuit of the Americas (COTA)',
    'Autódromo José Carlos Pace (Interlagos)',
    'Lusail International Circuit (Qatar)',
    'Circuit Paul Ricard',
    'Silverstone',
  ],
  'Extra Layouts': [
    'Circuit de la Sarthe - Mulsanne No Chicanes',
    'Bahrain International Circuit - Endurance',
    'Bahrain International Circuit - Outer',
    'Bahrain International Circuit - Paddock',
    'Fuji Speedway - Classic Layout',
    'Monza - Curva Grande',
    'Sebring - School Circuit',
    'Spa - Endurance Layout',
    'COTA - National Layout',
    'Lusail - Short Layout',
  ],
};

const ACC_TRACKS = {
  'Base Game': [
    'Circuit de Barcelona-Catalunya',
    'Brands Hatch',
    'Hungaroring',
    'Misano World Circuit Marco Simoncelli',
    'Autodromo Nazionale Monza',
    'Nürburgring - Grand Prix',
    'Circuit Paul Ricard',
    'Silverstone Circuit',
    'Circuit de Spa-Francorchamps',
    'Circuit Zandvoort',
    'Circuit Zolder',
  ],
  'Intercontinental GT Pack': [
    'Kyalami Grand Prix Circuit',
    'Mount Panorama Circuit - Bathurst',
    'Suzuka Circuit',
    'WeatherTech Raceway Laguna Seca',
  ],
  'British GT Pack': [
    'Donington Park',
    'Oulton Park - International',
    'Oulton Park - Foster',
    'Snetterton Circuit - Snetterton 300',
  ],
  'American Track Pack': [
    'Circuit of the Americas (COTA)',
    'Indianapolis Motor Speedway - Road Course',
    'Watkins Glen International',
  ],
  'Other DLC': [
    'Autodromo Internazionale Enzo e Dino Ferrari - Imola',
    'Circuit Ricardo Tormo - Valencia',
    'Red Bull Ring',
    'Nürburgring Nordschleife - 24H',
    'Nürburgring Nordschleife - Touristenfahrten',
  ],
};

const IRACING_TRACKS = {
  '🆕 New Tracks (2024–2025)': [
    'Misano World Circuit Marco Simoncelli - Grand Prix, National, Short',
    'Sachsenring - Full',
    'Kyalami Grand Prix Circuit - Full',
    'Chicago Street Course - 2023 Cup layout',
    'Adelaide Street Circuit - Full',
    'Thruxton Circuit - Full'
  ],
  '🟠 Oval': [
    'Bristol Motor Speedway - Oval, Dirt Oval',
    'Charlotte Motor Speedway - Oval, Legends Oval',
    'Chicagoland Speedway - Oval',
    'Darlington Raceway - Oval',
    'Dover Motor Speedway - Oval',
    'Iowa Speedway - Oval, Legends Oval',
    'Kansas Speedway - Oval',
    'Kentucky Speedway - Oval',
    'Las Vegas Motor Speedway - Oval',
    'Martinsville Speedway - Oval',
    'Michigan International Speedway - Oval',
    'Nashville Superspeedway - Oval',
    'New Hampshire Motor Speedway - Oval',
    'North Wilkesboro Speedway - Oval',
    'Phoenix Raceway - Oval',
    'Pocono Raceway - Oval',
    'Richmond Raceway - Oval',
    'Rockingham Speedway - Oval',
    'Talladega Superspeedway - Oval',
    'Texas Motor Speedway - Oval',
    'World Wide Technology Raceway - Oval'
  ],
  '🔵 Road': [
    'Circuit de Spa-Francorchamps - GP, Endurance',
    'Nürburgring Nordschleife - Full, Combined',
    'Circuit de la Sarthe (Le Mans) - Full, Bugatti',
    'Silverstone Circuit - GP, National, International',
    'Suzuka International - GP, East, West',
    'Monza - GP, Junior, Combined',
    'Road Atlanta - Full, Short',
    'Red Bull Ring - GP, National',
    'Hockenheimring - GP, National, Short',
    'Fuji Speedway - GP, Short',
    'Mugello - Full, Short',
    'Misano - GP, National',
    'Brands Hatch - GP, Indy',
    'Donington Park - GP, National',
    'Cadwell Park - Full, Club',
    'Algarve International Circuit - Full, Short',
    'Mount Panorama - Full',
    'MotorLand Aragón - GP, National',
    'Phillip Island - Full',
    'Sonoma Raceway - Full, Short',
    'Watkins Glen - Boot, Cup',
    'Sebring International Raceway - Full, Club',
    'Circuit Zandvoort - GP, National',
    'Canadian Tire Motorsports Park - Full',
    'Chicago Street Course - 2023 Cup',
    'Detroit Belle Isle - Full',
    'Miami International Autodrome - GP',
    'Adelaide Street Circuit - Full'
  ],
  '🟤 Dirt': [
    'Crandon International Raceway - Short, Long',
    'Bark River International Raceway - Full',
    'Firebird Motorsports Park - Short',
    'Wild West Motorsports Park - Full',
    'Lucas Oil Speedway - Short Course',
    'Millbridge Speedway - Short',
    'Cedar Lake Speedway - Full'
  ],
  '🟣 Dirt Oval': [
    'Eldora Speedway',
    'Knoxville Raceway',
    'Lernerville Speedway',
    'Lincoln Speedway',
    'Kokomo Speedway',
    'Port Royal Speedway',
    'Volusia Speedway Park',
    'Williams Grove Speedway',
    'Fairbury Speedway',
    'Huset’s Speedway',
    'Federated Raceway at I-55',
    'Kevin Harvick’s Kern Raceway',
    'Weedsport Speedway',
    'The Dirt Track at Charlotte'
  ],
  '🟡 Dirt Road (Rallycross)': [
    'Daytona RX',
    'Atlanta RX',
    'Phoenix RX',
    'Sonoma RX',
    'Lånkebanen (Hell RX)',
    'Lucas Oil Raceway RX',
    'Knockhill RX',
    'Brands Hatch RX',
    'Barcelona RX'
  ],
  '⚙️ Tech Tracks': [
    'Centripetal Circuit',
    'iRacing Superspeedway',
    'Langley Test Track',
    'Okayama Short (AI testbed)'
  ]
};


const RENNSPORT_CARS = {
  'GT3': [
    'Aston Martin V8 Vantage Evo GT3',
    'Audi R8 LMS GT3 Evo II',
    'BMW M4 GT3',
    'Ferrari 296 GT3',
    'Lamborghini Huracán GT3 Evo 2',
    'Mercedes-AMG GT3 Evo',
    'Porsche 911 GT3 R (992)',
  ],
  'GT4': [
    'BMW M4 GT4',
    'Porsche 718 Cayman GT4 Clubsport',
  ],
  'TCR': [
    'Audi RS3 LMS TCR',
    'Hyundai Elantra N TCR',
  ],
  'LMDh': [
    'BMW M Hybrid V8 LMDh',
    'Porsche 963 LMDh',
  ],
  'Cup / One-Make': [
    'BMW M2 CS Racing',
    'Porsche 911 GT3 Cup (992)',
    'Porsche Mission R',
    'Porsche 911 GT3 R Rennsport',
  ],
  'Other': [
    'Praga R1',
    'Formula RR',
  ],
};

const RENNSPORT_TRACKS = [
  'Circuit de Spa-Francorchamps',
  'Hockenheimring',
  'Autodromo Nazionale Monza',
  'Nürburgring GP',
  'Goodwood Hillclimb',
  '8ETA Circuit',
  'Daytona International Speedway',
  'Road Atlanta',
  'Founder\'s Track',
  'Orchard Drive',
];

const STEAM_GAME_MAPPING = {
  805550: 'acc',    // ACC
  244210: 'acevo',  // AC (use AC EVO as fallback)
  299970: 'pmr',    // PMR
  2207900: 'lmu',   // Le Mans Ultimate
  266410: 'iracing' // iRacing
};

const REVERSE_STEAM_GAME_MAPPING = {
  acc: 805550,
  acevo: 3058630,   // Assetto Corsa Evo (Confirmed)
  iracing: 266410,
  lmu: 2207900,
  pmr: 299970,
};

const SESSION_TYPES = ['practice', 'qualifying', 'race'];
const WEATHER_CONDITIONS = ['dry', 'damp', 'wet', 'mixed'];

export const SetupFormContext = createContext(null);

export default function SetupForm({ onSubmit, isLoading, autoSelectedGame, children }) {
  const [formData, setFormData] = useState(() => {
    const lastUsed = JSON.parse(localStorage.getItem('last_used_selection') || '{}');
    return {
      game: autoSelectedGame || lastUsed.game || 'acevo',
      track_name: lastUsed.track_name || '',
      car_name: lastUsed.car_name || '',
      session_type: 'practice',
      weather_condition: 'dry',
      track_temp: 30,
      air_temp: 25,
  handling_issues: [],
      coaching_goals: [],
      tire_temps: {
        fl: { inner: 0, middle: 0, outer: 0, carcass: 0, overall: 0 },
        fr: { inner: 0, middle: 0, outer: 0, carcass: 0, overall: 0 },
        rl: { inner: 0, middle: 0, outer: 0, carcass: 0, overall: 0 },
        rr: { inner: 0, middle: 0, outer: 0, carcass: 0, overall: 0 }
      },
      lap_time: '',
      target_lap_time: '',
      driver_feedback: '',
      setup_subjects: getDefaultSubjects()
    };
  });
  const { activeAdapter } = useAdapterController();
  const [selectedGame, setSelectedGame] = useState(autoSelectedGame || 'acevo');

  // Auto-sync from background simulation
  useEffect(() => {
    if (activeAdapter?.currentSession) {
      const { trackName, carModel, sessionType, weather } = activeAdapter.currentSession;
      
      setFormData(prev => {
        // Only update if current fields are empty or different from manual selection
        const updates = {};
        if (!prev.track_name || prev.track_name === 'None') updates.track_name = trackName;
        if (!prev.car_name || prev.car_name === 'None') updates.car_name = carModel;
        if (sessionType) updates.session_type = sessionType.toLowerCase().includes('race') ? 'race' : 
                                               sessionType.toLowerCase().includes('qual') ? 'qualifying' : 'practice';
        if (weather?.conditions) updates.weather_condition = weather.conditions.toLowerCase().includes('rain') ? 'rainy' : 
                                                            weather.conditions.toLowerCase().includes('cloud') ? 'overcast' : 'sunny';
        
        if (Object.keys(updates).length > 0) {
          console.log('[SetupForm] Auto-syncing from sim context:', updates);
          return { ...prev, ...updates };
        }
        return prev;
      });
    }
  }, [activeAdapter?.currentSession]);
  const [steamGames, setSteamGames] = useState([]);
  const [hasSteam, setHasSteam] = useState(false);
  const [lastUsed, setLastUsed] = useState(() => 
    JSON.parse(localStorage.getItem('last_used_selection') || '{}')
  );
  const [recentSelections, setRecentSelections] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('recent_selections') || '{}');
      return {
        track_name: stored.track_name || {},
        car_name: stored.car_name || {},
        session_type: stored.session_type || [],
        weather_condition: stored.weather_condition || []
      };
    } catch (_e) {
      return { track_name: {}, car_name: {}, session_type: [], weather_condition: [] };
    }
  });
  const [currentSetup, setCurrentSetup] = useState(null);
  const [setupFile, setSetupFile] = useState(null);
  const [isLoadingSetup, setIsLoadingSetup] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [unitSystem, setUnitSystem] = useState(() => localStorage.getItem('ddre_unit_system') || 'imperial');
  const [showSetupViewer, setShowSetupViewer] = useState(false);

  useEffect(() => {
    localStorage.setItem('ddre_unit_system', unitSystem);
  }, [unitSystem]);

  const getGameColor = (game) => {
    const customColors = JSON.parse(localStorage.getItem('custom_game_colors') || '{}');
    const defaultColors = {
      acc: '#a855f7',
      acevo: '#f43f5e',
      lmu: '#06b6d4',
      pmr: '#f59e0b',
      iracing: '#10b981',
      rennsport: '#22c55e'
    };
    return customColors[game] || defaultColors[game];
  };

  const MAX_RECENTS = 5;

  const updateRecent = (field, value, scope) => {
    setRecentSelections(prev => {
      const next = { ...prev };

      if (field === 'track_name' || field === 'car_name') {
        const scoped = { ...(next[field] || {}) };
        const key = scope || 'default';
        const list = scoped[key] || [];
        const newList = [value, ...list.filter((v) => v !== value)].slice(0, MAX_RECENTS);
        scoped[key] = newList;
        next[field] = scoped;
      } else {
        const list = next[field] || [];
        next[field] = [value, ...list.filter((v) => v !== value)].slice(0, MAX_RECENTS);
      }

      localStorage.setItem('recent_selections', JSON.stringify(next));
      return next;
    });
  };

  const getRecents = (field, scope) => {
    if (field === 'track_name' || field === 'car_name') {
      return recentSelections[field]?.[scope || 'default'] || [];
    }
    return recentSelections[field] || [];
  };

  const filterOutRecents = (items, field, scope) => {
    const recentSet = new Set(getRecents(field, scope));
    return items.filter(item => !recentSet.has(item));
  };

  const renderRecentItems = (field, scope = undefined) => {
    const recents = getRecents(field, scope);
    if (!recents || recents.length === 0) return null;

    return (
      <>
        <div className="px-2 py-1.5 text-[11px] font-semibold text-amber-400">Recently Used</div>
        {recents.map((item, idx) => (
          <SelectItem key={`recent-${field}-${idx}-${item}`} value={item} className="text-white">
            <div className="flex items-center gap-2 w-full min-w-0">
              <span className="truncate">{item}</span>
              <Badge className="shrink-0 ml-auto bg-amber-500/20 text-amber-400 border-amber-500/30 text-[10px] px-2 py-0.5 leading-none">
                Recent
              </Badge>
            </div>
          </SelectItem>
        ))}
        <div className="border-t border-white/15 my-1" />
      </>
    );
  };

  const handleTrackChange = (value) => {
    setFormData(prev => ({ ...prev, track_name: value }));
    updateRecent('track_name', value, selectedGame);
  };

  const handleCarChange = (value) => {
    setFormData(prev => ({ ...prev, car_name: value }));
    updateRecent('car_name', value, selectedGame);
  };

  const handleSessionTypeChange = (value) => {
    setFormData(prev => ({ ...prev, session_type: value }));
    updateRecent('session_type', value);
  };

  const handleWeatherChange = (value) => {
    setFormData(prev => ({ ...prev, weather_condition: value }));
    updateRecent('weather_condition', value);
  };

  const applyGameColor = useCallback((game) => {
    const color = getGameColor(game);
    document.documentElement.style.setProperty('--game-color', color);
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(color);
    const rgb = result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '244, 63, 94';
    document.documentElement.style.setProperty('--game-color-rgb', rgb);
  }, []);

  useEffect(() => {
    loadSteamGames();
  }, []);

  useEffect(() => {
    applyGameColor(selectedGame);
  }, [applyGameColor, selectedGame]);

  useEffect(() => {
    if (autoSelectedGame && autoSelectedGame !== selectedGame) {
      setSelectedGame(autoSelectedGame);
      setFormData(prev => ({ ...prev, game: autoSelectedGame }));
    }
  }, [autoSelectedGame, selectedGame]);

  const loadSteamGames = async () => {
    try {
      const user = await apiClient.auth.me();
      if (!user?.steam_id) return;

      const data = await apiClient.steam.getOwnedGames(user.steam_id);
      
      if (data.racing_games && data.racing_games.length > 0) {
        setSteamGames(data.racing_games);
        setHasSteam(true);
        
        // Auto-select most played racing game
        const mostPlayed = data.racing_games.reduce((max, game) => 
          game.playtime_forever > (max.playtime_forever || 0) ? game : max
        );
        
        const gameType = STEAM_GAME_MAPPING[mostPlayed.appid];
        if (gameType) {
          setSelectedGame(gameType);
          setFormData(prev => ({ ...prev, game: gameType }));
        }
      }
    } catch (_error) {
      // User not logged in or no Steam connection
      console.log('[SetupForm] Steam game detection skipped or failed');
    }
  };

  const handleLaunchGame = (gameId) => {
    if (!window?.electronAPI?.shell) return;
    
    const appId = REVERSE_STEAM_GAME_MAPPING[gameId];
    if (!appId) {
      toast.error(`No Steam App ID found for ${gameId}`);
      return;
    }

    toast.info(`Launching ${gameId.toUpperCase()}...`);
    window.electronAPI.shell.openExternal(`steam://run/${appId}`);
  };

  const toggleIssuePhase = (issueId, phaseId) => {
    setFormData(prev => {
      const nextIssues = [...prev.handling_issues];
      const existing = nextIssues.find(i => i.id === issueId);

      if (!existing) {
        nextIssues.push({ id: issueId, phases: [phaseId] });
      } else {
        const hasPhase = existing.phases?.includes(phaseId);
        const updatedPhases = hasPhase
          ? existing.phases.filter(p => p !== phaseId)
          : [...(existing.phases || []), phaseId];

        if (updatedPhases.length === 0) {
          // Remove issue entirely if no phases remain
          const filtered = nextIssues.filter(i => i.id !== issueId);
          return { ...prev, handling_issues: filtered };
        }

        const updated = nextIssues.map(i =>
          i.id === issueId ? { ...i, phases: updatedPhases } : i
        );

        return { ...prev, handling_issues: updated };
      }

      return { ...prev, handling_issues: nextIssues };
    });
  };

  const clearHandlingIssues = () => {
    setFormData(prev => ({ ...prev, handling_issues: [] }));
  };

  const toggleGoal = (goalId) => {
    setFormData(prev => ({
      ...prev,
      coaching_goals: prev.coaching_goals.includes(goalId)
        ? prev.coaching_goals.filter(id => id !== goalId)
        : [...prev.coaching_goals, goalId]
    }));
  };

  const getAcceptForGame = (game) => {
    switch (game) {
      case 'acc':
        return '.json,.accsetup'; // ACC uses JSON
      case 'acevo':
        return '.carsetup,.ini,.bin'; // AC Evo uses binary
      case 'iracing':
        return '.sto'; // iRacing uses binary
      case 'lmu':
        return '.svm,.json';
      case 'pmr':
        return '.xml,.vset'; // PMR uses XML/text
      case 'rennsport':
        return '.json,.setup';
      default:
        return '.carsetup,.setup,.ini,.bin,.json,.xml,.svm,.sto,.htm,.html,.vset';
    }
  };

  const handleSetupFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!selectedGame) {
      toast.error('Select a game before uploading a setup file');
      return;
    }

    setSetupFile(file);
    setIsLoadingSetup(true);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('phase', 'detect');
      formDataToSend.append('file1', file);
      formDataToSend.append('game', selectedGame);
      formDataToSend.append('fileName', file.name);

      const response = await apiClient.functions.invoke('analyze-binary-setup', formDataToSend);
      if (response?.data?.success) {
        setCurrentSetup(response.data);
        setShowSetupViewer(true);
        toast.success('Current setup loaded!');
        return;
      }

      // Fallback to local heuristic analysis when backend function is unavailable
      const localAnalysis = await analyzeSetupFileLocally(file, selectedGame);
      setCurrentSetup(localAnalysis);
      setShowSetupViewer(true);
      toast.success('Setup analyzed locally (offline mode)');
    } catch (error) {
      try {
        const localAnalysis = await analyzeSetupFileLocally(file, selectedGame);
        setCurrentSetup(localAnalysis);
        setShowSetupViewer(true);
        toast.success('Setup analyzed locally (offline mode)');
      } catch (fallbackError) {
        console.error('Local setup analysis failed:', fallbackError);
        toast.error('Error loading setup: ' + error.message);
      }
    } finally {
      setIsLoadingSetup(false);
    }
  };

  const formatPressure = (val) => {
    if (val === undefined || val === null || val === '') return '—';
    const num = Number(val);
    if (Number.isNaN(num)) return val;
    if (unitSystem === 'metric') {
      return `${(num / 14.5038).toFixed(2)} bar`;
    }
    return `${num.toFixed(1)} psi`;
  };

  const handleSubmit = async (e, mode = 'both') => {
    if (e) e.preventDefault();
    const selection = {
      game: formData.game,
      track_name: formData.track_name,
      car_name: formData.car_name
    };
    localStorage.setItem('last_used_selection', JSON.stringify(selection));
    setLastUsed(selection);
    
    // Include current setup in submission
    const dataToSubmit = {
      ...formData,
      current_setup: currentSetup
    };
    
    onSubmit(dataToSubmit, mode);
  };

  const handleWizardComplete = (wizardData) => {
    setFormData(prev => ({
      ...prev,
      handling_issues: wizardData.issues,
      coaching_goals: wizardData.goals
    }));
    setShowWizard(false);
    toast.success('Wizard goals applied!');
  };

  const handleApplyArchetype = (archetypeKey) => {
    if (!currentSetup) {
      toast.error('No setup loaded to transform');
      return;
    }

    const deltas = SetupArchetypeEngine.getTransformationDeltas(currentSetup, archetypeKey);
    if (deltas.length === 0) {
      toast.error('No transformation strategy found for this archetype');
      return;
    }

    // In a full implementation, this would open a dialog showing the changes
    // and allowing the user to apply them. For now, we'll notify the user.
    toast.success(`Transformation strategy generated for ${archetypeKey}`);
    console.log('Archetype Transformation Deltas:', deltas);
    
    // Auto-fill some feedback or notes based on the strategy
    const strategyNote = `Oracle Strategy [${archetypeKey}]: \n` + 
      deltas.map(d => `• ${d.parameter}: ${d.action} (${d.reason})`).join('\n');
    
    setFormData(prev => ({
      ...prev,
      driver_feedback: (prev.driver_feedback || '') + '\n\n' + strategyNote
    }));
  };

  const handleLoadSavedWork = (data, loadedSetup) => {
    if (data?.game) {
      setSelectedGame(data.game);
      applyGameColor(data.game);
    }
    setFormData(prev => ({ ...prev, ...(data || {}) }));
    setCurrentSetup(loadedSetup || null);
  };

  const getTempColor = (temp) => {
    if (temp === 0) return '#27272a'; // zinc-800 (no data)
    if (temp < 60) return '#3b82f6'; // blue (cold)
    if (temp < 75) return '#06b6d4'; // cyan (warming up)
    if (temp < 85) return '#10b981'; // green (optimal low)
    if (temp < 95) return '#22c55e'; // light green (optimal)
    if (temp < 105) return '#f59e0b'; // amber (getting hot)
    if (temp < 115) return '#f97316'; // orange (hot)
    return '#ef4444'; // red (overheating)
  };

  return (
    <SetupFormContext.Provider value={{ 
      formData, 
      setFormData, 
      selectedGame, 
      setSelectedGame,
      currentSetup, 
      setCurrentSetup,
      isLoading, 
      unitSystem 
    }}>
      <form onSubmit={handleSubmit} className="space-y-6">
      {/* Steam Suggestion Banner */}
      {hasSteam && steamGames.length > 0 && (
        <Card className="bg-gradient-to-r from-[#171a21] to-[#1b2838] border-[#66c0f4]/30">
          <CardContent className="py-3">
            <div className="flex items-center gap-3">
              <Gamepad2 className="w-5 h-5 text-[#66c0f4] flex-shrink-0" />
              <div className="flex-1">
                <p className="text-white text-sm font-medium">
                  Steam Connected • {steamGames.length} racing sim{steamGames.length !== 1 ? 's' : ''} detected
                </p>
                <p className="text-white/80 text-xs mt-0.5">
                  Your most played: {steamGames[0]?.name}
                </p>
              </div>
              <Sparkles className="w-4 h-4 text-[#66c0f4]" />
              </div>
              </CardContent>
              </Card>
              )}

      {/* Session Info */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-rose-500" />
              Session Information
            </CardTitle>
            {activeAdapter?.currentSession && (
              <div className="flex items-center gap-2">
                {activeAdapter.detectedGame && selectedGame && activeAdapter.detectedGame.toLowerCase() !== selectedGame.toLowerCase() && (
                  <Badge variant="destructive" className="flex items-center gap-1.5 animate-bounce shadow-lg shadow-rose-500/20">
                    <Zap className="w-3 h-3" />
                    Context Mismatch: {activeAdapter.detectedGame} Dev detected
                  </Badge>
                )}
                <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 flex items-center gap-1.5 animate-pulse shrink-0">
                  <MonitorPlay className="w-3.5 h-3.5" />
                  Sim Context Linked
                </Badge>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-white/80 text-sm">Game / Simulator</Label>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              {[
                { id: 'acc', label: 'ACC', icon: accIcon },
                { id: 'acevo', label: 'AC EVO', icon: acevoIcon },
                { id: 'iracing', label: 'iRacing', icon: iracingIcon },
                { id: 'lmu', label: 'LMU', icon: lmuIcon },
                { id: 'pmr', label: 'PMR', icon: pmrIcon },
                { id: 'rennsport', label: 'Rennsport', icon: rennsportIcon }
              ].map((game) => {
                const isActive = selectedGame === game.id;
                const color = getGameColor(game.id);
                
                return (
                  <div
                    key={game.id}
                    onClick={() => {
                      setSelectedGame(game.id);
                      setFormData(prev => ({ ...prev, game: game.id, track_name: '', car_name: '' }));
                      applyGameColor(game.id);
                    }}
                    className={`
                      relative group flex flex-col items-center justify-center p-3 rounded-xl border transition-all duration-300 cursor-pointer
                      ${isActive 
                        ? 'bg-white/10/80 border-cyan-500/50 shadow-[0_0_20px_-5px_rgba(6,182,212,0.3)]' 
                        : 'bg-white/5/40 border-white/10 hover:bg-white/10/60 hover:border-white/15'
                      }
                    `}
                  >
                    <div className={`
                      w-12 h-12 mb-2 rounded-lg p-1 flex items-center justify-center transition-transform duration-300 group-hover:scale-110
                      ${isActive ? 'bg-white/5' : 'bg-transparent'}
                    `}>
                      <img 
                        src={game.icon} 
                        alt={game.label} 
                        className="w-full h-full object-contain drop-shadow-lg"
                      />
                    </div>
                    <span className={`
                      text-xs font-semibold tracking-wide transition-colors
                      ${isActive ? 'text-white' : 'text-white/60 group-hover:text-white'}
                    `}>
                      {game.label}
                    </span>
                    
                    {isActive && (
                      <div className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-50" />
                    )}

                    {isActive && REVERSE_STEAM_GAME_MAPPING[game.id] && window.electronAPI && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLaunchGame(game.id);
                        }}
                        className="absolute -bottom-1 -right-1 p-1.5 bg-cyan-500 rounded-full shadow-lg shadow-cyan-500/20 transform scale-0 group-hover:scale-100 transition-transform duration-200 z-10 hover:bg-cyan-400"
                        title="Launch Game"
                      >
                        <Rocket className="w-3.5 h-3.5 text-white/10" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Current Setup Upload - MOVED TO TOP OF LOOP */}
          <div className="pt-4 border-t border-white/10">
            <div className="flex items-center justify-between mb-3">
              <Label className="text-white/80 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-500" />
                Step 1: Upload Baseline Setup (Optional)
              </Label>
              <div className="flex items-center gap-1 bg-white/10/70 border border-white/15 rounded-lg px-1 py-0.5 text-[10px]">
                <span className="text-white/60 pl-1">Units</span>
                <Button size="sm" variant="ghost" className={`h-5 px-1.5 ${unitSystem === 'imperial' ? 'bg-purple-500/20 text-purple-200' : 'text-white/60'}`} onClick={() => setUnitSystem('imperial')}>PSI</Button>
                <Button size="sm" variant="ghost" className={`h-5 px-1.5 ${unitSystem === 'metric' ? 'bg-purple-500/20 text-purple-200' : 'text-white/60'}`} onClick={() => setUnitSystem('metric')}>bar</Button>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Input
                type="file"
                accept={getAcceptForGame(selectedGame)}
                onChange={handleSetupFileUpload}
                disabled={isLoadingSetup}
                className="bg-white/10 border-white/15 text-white flex-1 h-9 text-xs"
              />
              {setupFile && (
                <Button type="button" variant="ghost" size="sm" onClick={() => { setSetupFile(null); setCurrentSetup(null); }} className="text-white/60 hover:text-rose-400 h-9">
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>

            {isLoadingSetup && (
              <div className="flex items-center gap-2 text-[11px] text-white/80 mt-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                Vault Analysis in progress...
              </div>
            )}

            {currentSetup && (
              <div className="mt-3 p-3 bg-green-500/5 border border-green-500/20 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-green-400 text-xs font-medium">{currentSetup.fileName} Loaded</span>
                </div>
                <Badge variant="outline" className="text-[10px] bg-green-500/10 border-green-500/30 text-green-400">
                  Ready for Physics Analysis
                </Badge>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-white/10 space-y-4">
            <Label className="text-white/80 text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Step 2: Track & Car Information
            </Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">Track Name</Label>
                {selectedGame === 'acevo' && (
                  <SearchableSelect
                    items={ACEVO_TRACKS}
                    value={formData.track_name}
                    onValueChange={handleTrackChange}
                    placeholder="Select a track..."
                    recentItems={getRecents('track_name', selectedGame)}
                    categoryColorClass="text-purple-400"
                  />
                )}
                {selectedGame === 'acc' && (
                  <SearchableSelect
                    items={ACC_TRACKS}
                    value={formData.track_name}
                    onValueChange={handleTrackChange}
                    placeholder="Select a track..."
                    recentItems={getRecents('track_name', selectedGame)}
                    categoryColorClass="text-purple-400"
                  />
                )}
                {selectedGame === 'pmr' && (
                  <SearchableSelect
                    items={PMR_TRACKS}
                    value={formData.track_name}
                    onValueChange={handleTrackChange}
                    placeholder="Select a track..."
                    recentItems={getRecents('track_name', selectedGame)}
                    categoryColorClass="text-amber-400"
                  />
                )}
                {selectedGame === 'lmu' && (
                  <SearchableSelect
                    items={LMU_TRACKS}
                    value={formData.track_name}
                    onValueChange={handleTrackChange}
                    placeholder="Select a track..."
                    recentItems={getRecents('track_name', selectedGame)}
                    categoryColorClass="text-cyan-400"
                  />
                )}
                {selectedGame === 'iracing' && (
                  <SearchableSelect
                    items={IRACING_TRACKS}
                    value={formData.track_name}
                    onValueChange={handleTrackChange}
                    placeholder="Select a track..."
                    recentItems={getRecents('track_name', selectedGame)}
                    categoryColorClass="text-emerald-400"
                  />
                )}
                {selectedGame === 'rennsport' && (
                  <SearchableSelect
                    items={RENNSPORT_TRACKS}
                    value={formData.track_name}
                    onValueChange={handleTrackChange}
                    placeholder="Select a track..."
                    recentItems={getRecents('track_name', selectedGame)}
                    categoryColorClass="text-green-400"
                  />
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-white/80 text-sm">Car</Label>
                {selectedGame === 'acevo' && (
                  <SearchableSelect
                    items={{
                      "Road Cars": ACEVO_ROAD_CARS,
                      "Racing Cars": ACEVO_RACING_CARS
                    }}
                    value={formData.car_name}
                    onValueChange={handleCarChange}
                    placeholder="Select a car..."
                    recentItems={getRecents('car_name', selectedGame)}
                    categoryColorClass="text-purple-400"
                  />
                )}
                {selectedGame === 'acc' && (
                  <SearchableSelect
                    items={ACC_CARS}
                    value={formData.car_name}
                    onValueChange={handleCarChange}
                    placeholder="Select a car..."
                    recentItems={getRecents('car_name', selectedGame)}
                    categoryColorClass="text-purple-400"
                  />
                )}
                {selectedGame === 'pmr' && (
                  <SearchableSelect
                    items={PMR_CARS}
                    value={formData.car_name}
                    onValueChange={handleCarChange}
                    placeholder="Select a car..."
                    recentItems={getRecents('car_name', selectedGame)}
                    categoryColorClass="text-amber-400"
                  />
                )}
                {selectedGame === 'lmu' && (
                  <SearchableSelect
                    items={LMU_CARS}
                    value={formData.car_name}
                    onValueChange={handleCarChange}
                    placeholder="Select a car..."
                    recentItems={getRecents('car_name', selectedGame)}
                    categoryColorClass="text-cyan-400"
                  />
                )}
                {selectedGame === 'iracing' && (
                  <SearchableSelect
                    items={IRACING_CARS}
                    value={formData.car_name}
                    onValueChange={handleCarChange}
                    placeholder="Select a car..."
                    recentItems={getRecents('car_name', selectedGame)}
                    categoryColorClass="text-emerald-400"
                  />
                )}
                {selectedGame === 'rennsport' && (
                  <SearchableSelect
                    items={RENNSPORT_CARS}
                    value={formData.car_name}
                    onValueChange={handleCarChange}
                    placeholder="Select a car..."
                    recentItems={getRecents('car_name', selectedGame)}
                    categoryColorClass="text-green-400"
                  />
                )}
              </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
              <Label className="text-white/80 text-sm">Session Type</Label>
            <SearchableSelect
              items={SESSION_TYPES}
              value={formData.session_type}
              onValueChange={handleSessionTypeChange}
              placeholder="Select session..."
              recentItems={getRecents('session_type')}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-white/80 text-sm">Weather</Label>
            <SearchableSelect
              items={WEATHER_CONDITIONS}
              value={formData.weather_condition}
              onValueChange={handleWeatherChange}
              placeholder="Select weather..."
              recentItems={getRecents('weather_condition')}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-white/80 text-sm">Best Lap Time</Label>
            <Input
              placeholder="e.g. 1:45.234"
              value={formData.lap_time}
              onChange={(e) => setFormData({ ...formData, lap_time: e.target.value })}
              className="bg-white/10 border-white/15 text-white placeholder:text-white/60"
            />
          </div>
        </div>
      </div>
    </CardContent>
  </Card>

      {/* Children injected here for sandwich layout */}
      {children}

      {/* Two Column Layout: Tire Temps + Pre-Race Intelligence Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Tire Temps */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Thermometer className="w-5 h-5 text-rose-500" />
            Tire Temperatures (°C)
          </CardTitle>
          <p className="text-white/60 text-sm mt-1">
            Enter hot tire temps after a full-speed lap • Not pit lane temps
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            {/* Front Left */}
            <div className="space-y-3">
              <Label className="text-white/80 text-sm font-semibold">Front Left</Label>
              {/* Overall temp for simple games */}
              <div className="space-y-1">
                <Label className="text-white/60 text-[10px]">Overall (for games without zones)</Label>
                <Input type="number" value={formData.tire_temps.fl.overall} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fl: { ...formData.tire_temps.fl, overall: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" placeholder="Single temp" />
              </div>
              <div className="flex items-center gap-3">
                <div className="relative flex items-center gap-2">
                  <div className="text-center">
                    <div className="text-white/60 text-[10px] mb-1">Carcass</div>
                    <Input type="number" value={formData.tire_temps.fl.carcass} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fl: { ...formData.tire_temps.fl, carcass: Number(e.target.value) }}})} className="w-14 h-8 bg-white/10 border-white/15 text-white text-center text-xs" />
                  </div>
                  {/* Tire core */}
                  <div className="w-12 h-20 rounded-md bg-white/10 border-2 border-white/15 relative">
                    {/* Temperature segments */}
                    <div className="absolute -left-3 top-0 h-full flex flex-col justify-between py-0.5">
                      <div className="w-2 h-[30%] rounded-l" style={{ backgroundColor: getTempColor(formData.tire_temps.fl.outer) }} />
                      <div className="w-2 h-[30%] rounded-l" style={{ backgroundColor: getTempColor(formData.tire_temps.fl.middle) }} />
                      <div className="w-2 h-[30%] rounded-l" style={{ backgroundColor: getTempColor(formData.tire_temps.fl.inner) }} />
                    </div>
                  </div>
                </div>
                <div className="flex-1 grid grid-cols-3 gap-2 text-xs">
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Outer</Label>
                    <Input type="number" value={formData.tire_temps.fl.outer} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fl: { ...formData.tire_temps.fl, outer: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Middle</Label>
                    <Input type="number" value={formData.tire_temps.fl.middle} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fl: { ...formData.tire_temps.fl, middle: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Inner</Label>
                    <Input type="number" value={formData.tire_temps.fl.inner} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fl: { ...formData.tire_temps.fl, inner: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                </div>
              </div>
            </div>

            {/* Front Right */}
            <div className="space-y-3">
              <Label className="text-white/80 text-sm font-semibold">Front Right</Label>
              {/* Overall temp for simple games */}
              <div className="space-y-1">
                <Label className="text-white/60 text-[10px]">Overall (for games without zones)</Label>
                <Input type="number" value={formData.tire_temps.fr.overall} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fr: { ...formData.tire_temps.fr, overall: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" placeholder="Single temp" />
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1 grid grid-cols-3 gap-2 text-xs">
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Inner</Label>
                    <Input type="number" value={formData.tire_temps.fr.inner} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fr: { ...formData.tire_temps.fr, inner: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Middle</Label>
                    <Input type="number" value={formData.tire_temps.fr.middle} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fr: { ...formData.tire_temps.fr, middle: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Outer</Label>
                    <Input type="number" value={formData.tire_temps.fr.outer} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fr: { ...formData.tire_temps.fr, outer: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                </div>
                <div className="relative flex items-center gap-2">
                  <div className="w-12 h-20 rounded-md bg-white/10 border-2 border-white/15 relative">
                    <div className="absolute -right-3 top-0 h-full flex flex-col justify-between py-0.5">
                      <div className="w-2 h-[30%] rounded-r" style={{ backgroundColor: getTempColor(formData.tire_temps.fr.inner) }} />
                      <div className="w-2 h-[30%] rounded-r" style={{ backgroundColor: getTempColor(formData.tire_temps.fr.middle) }} />
                      <div className="w-2 h-[30%] rounded-r" style={{ backgroundColor: getTempColor(formData.tire_temps.fr.outer) }} />
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-white/60 text-[10px] mb-1">Carcass</div>
                    <Input type="number" value={formData.tire_temps.fr.carcass} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, fr: { ...formData.tire_temps.fr, carcass: Number(e.target.value) }}})} className="w-14 h-8 bg-white/10 border-white/15 text-white text-center text-xs" />
                  </div>
                </div>
              </div>
            </div>

            {/* Rear Left */}
            <div className="space-y-3">
              <Label className="text-white/80 text-sm font-semibold">Rear Left</Label>
              {/* Overall temp for simple games */}
              <div className="space-y-1">
                <Label className="text-white/60 text-[10px]">Overall (for games without zones)</Label>
                <Input type="number" value={formData.tire_temps.rl.overall} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rl: { ...formData.tire_temps.rl, overall: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" placeholder="Single temp" />
              </div>
              <div className="flex items-center gap-3">
                <div className="relative flex items-center gap-2">
                  <div className="text-center">
                    <div className="text-white/60 text-[10px] mb-1">Carcass</div>
                    <Input type="number" value={formData.tire_temps.rl.carcass} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rl: { ...formData.tire_temps.rl, carcass: Number(e.target.value) }}})} className="w-14 h-8 bg-white/10 border-white/15 text-white text-center text-xs" />
                  </div>
                  <div className="w-12 h-20 rounded-md bg-white/10 border-2 border-white/15 relative">
                    <div className="absolute -left-3 top-0 h-full flex flex-col justify-between py-0.5">
                      <div className="w-2 h-[30%] rounded-l" style={{ backgroundColor: getTempColor(formData.tire_temps.rl.outer) }} />
                      <div className="w-2 h-[30%] rounded-l" style={{ backgroundColor: getTempColor(formData.tire_temps.rl.middle) }} />
                      <div className="w-2 h-[30%] rounded-l" style={{ backgroundColor: getTempColor(formData.tire_temps.rl.inner) }} />
                    </div>
                  </div>
                </div>
                <div className="flex-1 grid grid-cols-3 gap-2 text-xs">
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Outer</Label>
                    <Input type="number" value={formData.tire_temps.rl.outer} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rl: { ...formData.tire_temps.rl, outer: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Middle</Label>
                    <Input type="number" value={formData.tire_temps.rl.middle} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rl: { ...formData.tire_temps.rl, middle: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Inner</Label>
                    <Input type="number" value={formData.tire_temps.rl.inner} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rl: { ...formData.tire_temps.rl, inner: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                </div>
              </div>
            </div>

            {/* Rear Right */}
            <div className="space-y-3">
              <Label className="text-white/80 text-sm font-semibold">Rear Right</Label>
              {/* Overall temp for simple games */}
              <div className="space-y-1">
                <Label className="text-white/60 text-[10px]">Overall (for games without zones)</Label>
                <Input type="number" value={formData.tire_temps.rr.overall} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rr: { ...formData.tire_temps.rr, overall: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" placeholder="Single temp" />
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1 grid grid-cols-3 gap-2 text-xs">
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Inner</Label>
                    <Input type="number" value={formData.tire_temps.rr.inner} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rr: { ...formData.tire_temps.rr, inner: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Middle</Label>
                    <Input type="number" value={formData.tire_temps.rr.middle} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rr: { ...formData.tire_temps.rr, middle: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-white/60 text-[10px]">Outer</Label>
                    <Input type="number" value={formData.tire_temps.rr.outer} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rr: { ...formData.tire_temps.rr, outer: Number(e.target.value) }}})} className="h-8 bg-white/10 border-white/15 text-white text-center" />
                  </div>
                </div>
                <div className="relative flex items-center gap-2">
                  <div className="w-12 h-20 rounded-md bg-white/10 border-2 border-white/15 relative">
                    <div className="absolute -right-3 top-0 h-full flex flex-col justify-between py-0.5">
                      <div className="w-2 h-[30%] rounded-r" style={{ backgroundColor: getTempColor(formData.tire_temps.rr.inner) }} />
                      <div className="w-2 h-[30%] rounded-r" style={{ backgroundColor: getTempColor(formData.tire_temps.rr.middle) }} />
                      <div className="w-2 h-[30%] rounded-r" style={{ backgroundColor: getTempColor(formData.tire_temps.rr.outer) }} />
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-white/60 text-[10px] mb-1">Carcass</div>
                    <Input type="number" value={formData.tire_temps.rr.carcass} onChange={(e) => setFormData({ ...formData, tire_temps: { ...formData.tire_temps, rr: { ...formData.tire_temps.rr, carcass: Number(e.target.value) }}})} className="w-14 h-8 bg-white/10 border-white/15 text-white text-center text-xs" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 🏛️ Cathedral Intelligence Center (Phase 7: Archetypes & Physics) */}
      {/* This section is now HIGHLIGHTED and side-by-side with Tire Temps */}
      <div className="flex flex-col space-y-4">
        <div className="w-full text-center space-y-2">
          <Badge className={`bg-purple-500/10 text-purple-400 border-purple-500/30 px-3 py-1 transition-all ${currentSetup ? 'opacity-100' : 'opacity-30'}`}>
            PRE-RACE INTELLIGENCE HUB
          </Badge>
          <h2 className={`text-xl font-orbitron font-bold text-white transition-all ${currentSetup ? 'opacity-100' : 'opacity-30'}`}>
            Cathedral Setup Analysis
          </h2>
          {!currentSetup && (
            <p className="text-white/60 text-sm mx-auto italic">
              Upload a setup file above to ignite the Pre-Race Physics Engine and Archetype Detection.
            </p>
          )}
        </div>

        {currentSetup && (
          <div className="w-full transition-all animate-in fade-in slide-in-from-top-4 duration-500">
            <SetupIntelligenceHub 
              setup={currentSetup} 
              trackName={formData.track_name}
              onApplyArchetype={handleApplyArchetype}
            />
          </div>
        )}
      </div>
      </div> {/* End of two-column grid */}

      {/* Issues Trackers Below */}
      {formData.handling_issues.length > 0 && (
        <IssueFrequencyTracker currentIssues={formData.handling_issues.map(i => i.id)} />
      )}

      {/* Handling Issues - Tactical Selector (QoL Fix) */}
      {showWizard ? (
        <SetupWizard 
          onComplete={handleWizardComplete}
          onCancel={() => setShowWizard(false)}
        />
      ) : (
        <div className="space-y-4">
          <TacticalHandlingSelector 
            selectedIssues={formData.handling_issues} 
            onIssuesChange={(newIssues) => setFormData(prev => ({ ...prev, handling_issues: newIssues }))}
          />
          
          <div className="flex justify-end">
             <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowWizard(true)}
                className="text-white/60 hover:text-cyan-400 text-xs"
              >
                <Sparkles className="w-3 h-3 mr-1.5" />
                Need help? Try the Wizard
              </Button>
          </div>
        </div>
      )}

      {/* Driver Feedback */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white">Additional Feedback</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Describe any other issues, specific corner problems, or notes about the car's behavior..."
            value={formData.driver_feedback}
            onChange={(e) => setFormData({ ...formData, driver_feedback: e.target.value })}
            className="bg-white/10 border-white/15 text-white placeholder:text-white/60 min-h-[100px]"
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
        <Button
          type="button"
          disabled={isLoading || !formData.track_name || !formData.car_name}
          onClick={(e) => handleSubmit(e, 'setup')}
          className="bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white font-semibold py-6 text-lg shadow-lg shadow-rose-500/20"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              Analyzing Setup...
            </>
          ) : (
            <>
              <RotateCcw className="w-5 h-5 mr-2" />
              Get Setup Analysis
            </>
          )}
        </Button>

        <Button
          type="button"
          disabled={isLoading || !formData.track_name || !formData.car_name}
          onClick={(e) => handleSubmit(e, 'coaching')}
          className="bg-white/10 hover:bg-white/30 text-cyan-400 border border-cyan-500/30 font-semibold py-6 text-lg shadow-lg shadow-cyan-500/10"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              Generating Coaching...
            </>
          ) : (
            <>
              <GraduationCap className="w-5 h-5 mr-2" />
              Get Driver Coaching
            </>
          )}
        </Button>
      </div>
    </form>
    
    <SetupViewerModal 
      isOpen={showSetupViewer}
      onClose={() => setShowSetupViewer(false)}
      setupData={currentSetup}
      game={selectedGame}
    />
    </SetupFormContext.Provider>
  );
}