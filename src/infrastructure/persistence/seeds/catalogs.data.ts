/**
 * Datos semilla de catálogos (T2 de `Docs/plan_implementacion.md`).
 *
 * Los 262 municipios y sus códigos CNR (departamento de 2 dígitos + municipio
 * de 2) provienen del GeoJSON público de límites municipales de El Salvador
 * (CNR). Es la división geográfica tradicional; no es el CAT-013 del MH, que
 * usa distritos y se gestionará aparte para DTE.
 *
 * Es data pura: no importa Drizzle ni toca la base de datos. El aplicador
 * vive en `seed-catalogs.ts` y es idempotente; este archivo se puede probar
 * sin PostgreSQL.
 */

export interface PaisSeed {
  codigo: string;
  nombre: string;
}

export interface DepartamentoSeed {
  codigo: string;
  nombre: string;
}

export interface MunicipioSeed {
  departamentoCodigo: string;
  codigo: string;
  nombre: string;
}

export interface MonedaSeed {
  codigo: string;
  nombre: string;
  simbolo: string;
  decimales: number;
}

export interface BancoSeed {
  nombre: string;
  codigo: string | null;
}

export interface ZonaSeed {
  nombre: string;
  descripcion: string;
}

export interface ListaPrecioSeed {
  nombre: string;
  monedaCodigo: string;
  esDefault: boolean;
}

export interface CategoriaClienteSeed {
  nombre: string;
  listaPrecioNombre: string;
}

export interface CategoriaProveedorSeed {
  nombre: string;
}

export type TipoImpuestoSeed =
  | 'iva'
  | 'retencion_renta'
  | 'retencion_iva'
  | 'percepcion'
  | 'otro';

export interface ImpuestoSeed {
  codigo: string;
  nombre: string;
  tipo: TipoImpuestoSeed;
  tasa: string;
  incluidoEnPrecio: boolean;
  vigenteDesde: string;
  vigenteHasta: string | null;
}

export const paises: readonly PaisSeed[] = [
  { codigo: 'SV', nombre: 'El Salvador' },
];

export const departamentos: readonly DepartamentoSeed[] = [
  { codigo: '01', nombre: 'Ahuachapán' },
  { codigo: '02', nombre: 'Santa Ana' },
  { codigo: '03', nombre: 'Sonsonate' },
  { codigo: '04', nombre: 'Chalatenango' },
  { codigo: '05', nombre: 'La Libertad' },
  { codigo: '06', nombre: 'San Salvador' },
  { codigo: '07', nombre: 'Cuscatlán' },
  { codigo: '08', nombre: 'La Paz' },
  { codigo: '09', nombre: 'Cabañas' },
  { codigo: '10', nombre: 'San Vicente' },
  { codigo: '11', nombre: 'Usulután' },
  { codigo: '12', nombre: 'San Miguel' },
  { codigo: '13', nombre: 'Morazán' },
  { codigo: '14', nombre: 'La Unión' },
];

export const municipios: readonly MunicipioSeed[] = [
  { departamentoCodigo: '01', codigo: '0101', nombre: 'Ahuachapán' },
  { departamentoCodigo: '01', codigo: '0102', nombre: 'Apaneca' },
  { departamentoCodigo: '01', codigo: '0103', nombre: 'Atiquizaya' },
  { departamentoCodigo: '01', codigo: '0104', nombre: 'Concepción de Ataco' },
  { departamentoCodigo: '01', codigo: '0105', nombre: 'El Refugio' },
  { departamentoCodigo: '01', codigo: '0106', nombre: 'Guaymango' },
  { departamentoCodigo: '01', codigo: '0107', nombre: 'Jujutla' },
  { departamentoCodigo: '01', codigo: '0108', nombre: 'San Francisco Menéndez' },
  { departamentoCodigo: '01', codigo: '0109', nombre: 'San Lorenzo' },
  { departamentoCodigo: '01', codigo: '0110', nombre: 'San Pedro Puxtla' },
  { departamentoCodigo: '01', codigo: '0111', nombre: 'Tacuba' },
  { departamentoCodigo: '01', codigo: '0112', nombre: 'Turín' },
  { departamentoCodigo: '02', codigo: '0201', nombre: 'Candelaria de la Frontera' },
  { departamentoCodigo: '02', codigo: '0202', nombre: 'Coatepeque' },
  { departamentoCodigo: '02', codigo: '0203', nombre: 'Chalchuapa' },
  { departamentoCodigo: '02', codigo: '0204', nombre: 'El Congo' },
  { departamentoCodigo: '02', codigo: '0205', nombre: 'El Porvenir' },
  { departamentoCodigo: '02', codigo: '0206', nombre: 'Masahuat' },
  { departamentoCodigo: '02', codigo: '0207', nombre: 'Metapán' },
  { departamentoCodigo: '02', codigo: '0208', nombre: 'San Antonio Pajonal' },
  { departamentoCodigo: '02', codigo: '0209', nombre: 'San Sebastián Salitrillo' },
  { departamentoCodigo: '02', codigo: '0210', nombre: 'Santa Ana' },
  { departamentoCodigo: '02', codigo: '0211', nombre: 'Santa Rosa Guachipilín' },
  { departamentoCodigo: '02', codigo: '0212', nombre: 'Santiago de la Frontera' },
  { departamentoCodigo: '02', codigo: '0213', nombre: 'Texistepeque' },
  { departamentoCodigo: '03', codigo: '0301', nombre: 'Acajutla' },
  { departamentoCodigo: '03', codigo: '0302', nombre: 'Armenia' },
  { departamentoCodigo: '03', codigo: '0303', nombre: 'Caluco' },
  { departamentoCodigo: '03', codigo: '0304', nombre: 'Cuisnahuat' },
  { departamentoCodigo: '03', codigo: '0305', nombre: 'Santa Isabel Ishuatán' },
  { departamentoCodigo: '03', codigo: '0306', nombre: 'Izalco' },
  { departamentoCodigo: '03', codigo: '0307', nombre: 'Juayúa' },
  { departamentoCodigo: '03', codigo: '0308', nombre: 'Nahuizalco' },
  { departamentoCodigo: '03', codigo: '0309', nombre: 'Nahulingo' },
  { departamentoCodigo: '03', codigo: '0310', nombre: 'Salcoatitán' },
  { departamentoCodigo: '03', codigo: '0311', nombre: 'San Antonio del Monte' },
  { departamentoCodigo: '03', codigo: '0312', nombre: 'San Julián' },
  { departamentoCodigo: '03', codigo: '0313', nombre: 'Santa Catarina Masahuat' },
  { departamentoCodigo: '03', codigo: '0314', nombre: 'Santo Domingo de Guzmán' },
  { departamentoCodigo: '03', codigo: '0315', nombre: 'Sonsonate' },
  { departamentoCodigo: '03', codigo: '0316', nombre: 'Sonzacate' },
  { departamentoCodigo: '04', codigo: '0401', nombre: 'Agua Caliente' },
  { departamentoCodigo: '04', codigo: '0402', nombre: 'Arcatao' },
  { departamentoCodigo: '04', codigo: '0403', nombre: 'Azacualpa' },
  { departamentoCodigo: '04', codigo: '0404', nombre: 'Citalá' },
  { departamentoCodigo: '04', codigo: '0405', nombre: 'Comalapa' },
  { departamentoCodigo: '04', codigo: '0406', nombre: 'Concepción Quezaltepeque' },
  { departamentoCodigo: '04', codigo: '0407', nombre: 'Chalatenango' },
  { departamentoCodigo: '04', codigo: '0408', nombre: 'Dulce Nombre de María' },
  { departamentoCodigo: '04', codigo: '0409', nombre: 'El Carrizal' },
  { departamentoCodigo: '04', codigo: '0410', nombre: 'El Paraíso' },
  { departamentoCodigo: '04', codigo: '0411', nombre: 'La Laguna' },
  { departamentoCodigo: '04', codigo: '0412', nombre: 'La Palma' },
  { departamentoCodigo: '04', codigo: '0413', nombre: 'La Reina' },
  { departamentoCodigo: '04', codigo: '0414', nombre: 'Las Vueltas' },
  { departamentoCodigo: '04', codigo: '0415', nombre: 'Nombre de Jesús' },
  { departamentoCodigo: '04', codigo: '0416', nombre: 'Nueva Concepción' },
  { departamentoCodigo: '04', codigo: '0417', nombre: 'Nueva Trinidad' },
  { departamentoCodigo: '04', codigo: '0418', nombre: 'Ojos de Agua' },
  { departamentoCodigo: '04', codigo: '0419', nombre: 'Potonico' },
  { departamentoCodigo: '04', codigo: '0420', nombre: 'San Antonio de la Cruz' },
  { departamentoCodigo: '04', codigo: '0421', nombre: 'San Antonio Los Ranchos' },
  { departamentoCodigo: '04', codigo: '0422', nombre: 'San Fernando' },
  { departamentoCodigo: '04', codigo: '0423', nombre: 'San Francisco Lempa' },
  { departamentoCodigo: '04', codigo: '0424', nombre: 'San Francisco Morazán' },
  { departamentoCodigo: '04', codigo: '0425', nombre: 'San Ignacio' },
  { departamentoCodigo: '04', codigo: '0426', nombre: 'San Isidro Labrador' },
  { departamentoCodigo: '04', codigo: '0427', nombre: 'Cancasque' },
  { departamentoCodigo: '04', codigo: '0428', nombre: 'Las Flores' },
  { departamentoCodigo: '04', codigo: '0429', nombre: 'San Luis del Carmen' },
  { departamentoCodigo: '04', codigo: '0430', nombre: 'San Miguel de Mercedes' },
  { departamentoCodigo: '04', codigo: '0431', nombre: 'San Rafael' },
  { departamentoCodigo: '04', codigo: '0432', nombre: 'Santa Rita' },
  { departamentoCodigo: '04', codigo: '0433', nombre: 'Tejutla' },
  { departamentoCodigo: '05', codigo: '0501', nombre: 'Antiguo Cuscatlán' },
  { departamentoCodigo: '05', codigo: '0502', nombre: 'Ciudad Arce' },
  { departamentoCodigo: '05', codigo: '0503', nombre: 'Colón' },
  { departamentoCodigo: '05', codigo: '0504', nombre: 'Comasagua' },
  { departamentoCodigo: '05', codigo: '0505', nombre: 'Chiltiupán' },
  { departamentoCodigo: '05', codigo: '0506', nombre: 'Huizúcar' },
  { departamentoCodigo: '05', codigo: '0507', nombre: 'Jayaque' },
  { departamentoCodigo: '05', codigo: '0508', nombre: 'Jicalapa' },
  { departamentoCodigo: '05', codigo: '0509', nombre: 'La Libertad' },
  { departamentoCodigo: '05', codigo: '0510', nombre: 'Nuevo Cuscatlán' },
  { departamentoCodigo: '05', codigo: '0511', nombre: 'Santa Tecla' },
  { departamentoCodigo: '05', codigo: '0512', nombre: 'Quezaltepeque' },
  { departamentoCodigo: '05', codigo: '0513', nombre: 'Sacacoyo' },
  { departamentoCodigo: '05', codigo: '0514', nombre: 'San José Villanueva' },
  { departamentoCodigo: '05', codigo: '0515', nombre: 'San Juan Opico' },
  { departamentoCodigo: '05', codigo: '0516', nombre: 'San Matías' },
  { departamentoCodigo: '05', codigo: '0517', nombre: 'San Pablo Tacachico' },
  { departamentoCodigo: '05', codigo: '0518', nombre: 'Tamanique' },
  { departamentoCodigo: '05', codigo: '0519', nombre: 'Talnique' },
  { departamentoCodigo: '05', codigo: '0520', nombre: 'Teotepeque' },
  { departamentoCodigo: '05', codigo: '0521', nombre: 'Tepecoyo' },
  { departamentoCodigo: '05', codigo: '0522', nombre: 'Zaragoza' },
  { departamentoCodigo: '06', codigo: '0601', nombre: 'Aguilares' },
  { departamentoCodigo: '06', codigo: '0602', nombre: 'Apopa' },
  { departamentoCodigo: '06', codigo: '0603', nombre: 'Ayutuxtepeque' },
  { departamentoCodigo: '06', codigo: '0604', nombre: 'Cuscatancingo' },
  { departamentoCodigo: '06', codigo: '0605', nombre: 'El Paisnal' },
  { departamentoCodigo: '06', codigo: '0606', nombre: 'Guazapa' },
  { departamentoCodigo: '06', codigo: '0607', nombre: 'Ilopango' },
  { departamentoCodigo: '06', codigo: '0608', nombre: 'Mejicanos' },
  { departamentoCodigo: '06', codigo: '0609', nombre: 'Nejapa' },
  { departamentoCodigo: '06', codigo: '0610', nombre: 'Panchimalco' },
  { departamentoCodigo: '06', codigo: '0611', nombre: 'Rosario de Mora' },
  { departamentoCodigo: '06', codigo: '0612', nombre: 'San Marcos' },
  { departamentoCodigo: '06', codigo: '0613', nombre: 'San Martín' },
  { departamentoCodigo: '06', codigo: '0614', nombre: 'San Salvador' },
  { departamentoCodigo: '06', codigo: '0615', nombre: 'Santiago Texacuangos' },
  { departamentoCodigo: '06', codigo: '0616', nombre: 'Santo Tomás' },
  { departamentoCodigo: '06', codigo: '0617', nombre: 'Soyapango' },
  { departamentoCodigo: '06', codigo: '0618', nombre: 'Tonacatepeque' },
  { departamentoCodigo: '06', codigo: '0619', nombre: 'Delgado' },
  { departamentoCodigo: '07', codigo: '0701', nombre: 'Candelaria' },
  { departamentoCodigo: '07', codigo: '0702', nombre: 'Cojutepeque' },
  { departamentoCodigo: '07', codigo: '0703', nombre: 'El Carmen' },
  { departamentoCodigo: '07', codigo: '0704', nombre: 'El Rosario' },
  { departamentoCodigo: '07', codigo: '0705', nombre: 'Monte San Juan' },
  { departamentoCodigo: '07', codigo: '0706', nombre: 'Oratorio de Concepción' },
  { departamentoCodigo: '07', codigo: '0707', nombre: 'San Bartolomé Perulapía' },
  { departamentoCodigo: '07', codigo: '0708', nombre: 'San Cristóbal' },
  { departamentoCodigo: '07', codigo: '0709', nombre: 'San José Guayabal' },
  { departamentoCodigo: '07', codigo: '0710', nombre: 'San Pedro Perulapán' },
  { departamentoCodigo: '07', codigo: '0711', nombre: 'San Rafael Cedros' },
  { departamentoCodigo: '07', codigo: '0712', nombre: 'San Ramón' },
  { departamentoCodigo: '07', codigo: '0713', nombre: 'Santa Cruz Analquito' },
  { departamentoCodigo: '07', codigo: '0714', nombre: 'Santa Cruz Michapa' },
  { departamentoCodigo: '07', codigo: '0715', nombre: 'Suchitoto' },
  { departamentoCodigo: '07', codigo: '0716', nombre: 'Tenancingo' },
  { departamentoCodigo: '08', codigo: '0801', nombre: 'Cuyultitán' },
  { departamentoCodigo: '08', codigo: '0802', nombre: 'El Rosario' },
  { departamentoCodigo: '08', codigo: '0803', nombre: 'Jerusalén' },
  { departamentoCodigo: '08', codigo: '0804', nombre: 'Mercedes La Ceiba' },
  { departamentoCodigo: '08', codigo: '0805', nombre: 'Olocuilta' },
  { departamentoCodigo: '08', codigo: '0806', nombre: 'Paraíso de Osorio' },
  { departamentoCodigo: '08', codigo: '0807', nombre: 'San Antonio Masahuat' },
  { departamentoCodigo: '08', codigo: '0808', nombre: 'San Emigdio' },
  { departamentoCodigo: '08', codigo: '0809', nombre: 'San Francisco Chinameca' },
  { departamentoCodigo: '08', codigo: '0810', nombre: 'San Juan Nonualco' },
  { departamentoCodigo: '08', codigo: '0811', nombre: 'San Juan Talpa' },
  { departamentoCodigo: '08', codigo: '0812', nombre: 'San Juan Tepezontes' },
  { departamentoCodigo: '08', codigo: '0813', nombre: 'San Luis Talpa' },
  { departamentoCodigo: '08', codigo: '0814', nombre: 'San Miguel Tepezontes' },
  { departamentoCodigo: '08', codigo: '0815', nombre: 'San Pedro Masahuat' },
  { departamentoCodigo: '08', codigo: '0816', nombre: 'San Pedro Nonualco' },
  { departamentoCodigo: '08', codigo: '0817', nombre: 'San Rafael Obrajuelo' },
  { departamentoCodigo: '08', codigo: '0818', nombre: 'Santa María Ostuma' },
  { departamentoCodigo: '08', codigo: '0819', nombre: 'Santiago Nonualco' },
  { departamentoCodigo: '08', codigo: '0820', nombre: 'Tapalhuaca' },
  { departamentoCodigo: '08', codigo: '0821', nombre: 'Zacatecoluca' },
  { departamentoCodigo: '08', codigo: '0822', nombre: 'San Luis La Herradura' },
  { departamentoCodigo: '09', codigo: '0901', nombre: 'Cinquera' },
  { departamentoCodigo: '09', codigo: '0902', nombre: 'Guacotecti' },
  { departamentoCodigo: '09', codigo: '0903', nombre: 'Ilobasco' },
  { departamentoCodigo: '09', codigo: '0904', nombre: 'Jutiapa' },
  { departamentoCodigo: '09', codigo: '0905', nombre: 'San Isidro' },
  { departamentoCodigo: '09', codigo: '0906', nombre: 'Sensuntepeque' },
  { departamentoCodigo: '09', codigo: '0907', nombre: 'Tejutepeque' },
  { departamentoCodigo: '09', codigo: '0908', nombre: 'Victoria' },
  { departamentoCodigo: '09', codigo: '0909', nombre: 'Dolores' },
  { departamentoCodigo: '10', codigo: '1001', nombre: 'Apastepeque' },
  { departamentoCodigo: '10', codigo: '1002', nombre: 'Guadalupe' },
  { departamentoCodigo: '10', codigo: '1003', nombre: 'San Cayetano Istepeque' },
  { departamentoCodigo: '10', codigo: '1004', nombre: 'Santa Clara' },
  { departamentoCodigo: '10', codigo: '1005', nombre: 'Santo Domingo' },
  { departamentoCodigo: '10', codigo: '1006', nombre: 'San Esteban Catarina' },
  { departamentoCodigo: '10', codigo: '1007', nombre: 'San Ildefonso' },
  { departamentoCodigo: '10', codigo: '1008', nombre: 'San Lorenzo' },
  { departamentoCodigo: '10', codigo: '1009', nombre: 'San Sebastián' },
  { departamentoCodigo: '10', codigo: '1010', nombre: 'San Vicente' },
  { departamentoCodigo: '10', codigo: '1011', nombre: 'Tecoluca' },
  { departamentoCodigo: '10', codigo: '1012', nombre: 'Tepetitán' },
  { departamentoCodigo: '10', codigo: '1013', nombre: 'Verapaz' },
  { departamentoCodigo: '11', codigo: '1101', nombre: 'Alegría' },
  { departamentoCodigo: '11', codigo: '1102', nombre: 'Berlín' },
  { departamentoCodigo: '11', codigo: '1103', nombre: 'California' },
  { departamentoCodigo: '11', codigo: '1104', nombre: 'Concepción Batres' },
  { departamentoCodigo: '11', codigo: '1105', nombre: 'El Triunfo' },
  { departamentoCodigo: '11', codigo: '1106', nombre: 'Ereguayquín' },
  { departamentoCodigo: '11', codigo: '1107', nombre: 'Estanzuelas' },
  { departamentoCodigo: '11', codigo: '1108', nombre: 'Jiquilisco' },
  { departamentoCodigo: '11', codigo: '1109', nombre: 'Jucuapa' },
  { departamentoCodigo: '11', codigo: '1110', nombre: 'Jucuarán' },
  { departamentoCodigo: '11', codigo: '1111', nombre: 'Mercedes Umaña' },
  { departamentoCodigo: '11', codigo: '1112', nombre: 'Nueva Granada' },
  { departamentoCodigo: '11', codigo: '1113', nombre: 'Ozatlán' },
  { departamentoCodigo: '11', codigo: '1114', nombre: 'Puerto El Triunfo' },
  { departamentoCodigo: '11', codigo: '1115', nombre: 'San Agustín' },
  { departamentoCodigo: '11', codigo: '1116', nombre: 'San Buena Ventura' },
  { departamentoCodigo: '11', codigo: '1117', nombre: 'San Dionisio' },
  { departamentoCodigo: '11', codigo: '1118', nombre: 'Santa Elena' },
  { departamentoCodigo: '11', codigo: '1119', nombre: 'San Francisco Javier' },
  { departamentoCodigo: '11', codigo: '1120', nombre: 'Santa María' },
  { departamentoCodigo: '11', codigo: '1121', nombre: 'Santiago de Maria' },
  { departamentoCodigo: '11', codigo: '1122', nombre: 'Tecapan' },
  { departamentoCodigo: '11', codigo: '1123', nombre: 'Usulutan' },
  { departamentoCodigo: '12', codigo: '1201', nombre: 'Carolina' },
  { departamentoCodigo: '12', codigo: '1202', nombre: 'Ciudad Barrios' },
  { departamentoCodigo: '12', codigo: '1203', nombre: 'Comacarán' },
  { departamentoCodigo: '12', codigo: '1204', nombre: 'Chapeltique' },
  { departamentoCodigo: '12', codigo: '1205', nombre: 'Chinameca' },
  { departamentoCodigo: '12', codigo: '1206', nombre: 'Chirilagua' },
  { departamentoCodigo: '12', codigo: '1207', nombre: 'El Tránsito' },
  { departamentoCodigo: '12', codigo: '1208', nombre: 'Lolotique' },
  { departamentoCodigo: '12', codigo: '1209', nombre: 'Moncagua' },
  { departamentoCodigo: '12', codigo: '1210', nombre: 'Nueva Guadalupe' },
  { departamentoCodigo: '12', codigo: '1211', nombre: 'Nuevo Edén de San Juan' },
  { departamentoCodigo: '12', codigo: '1212', nombre: 'Quelepa' },
  { departamentoCodigo: '12', codigo: '1213', nombre: 'San Antonio' },
  { departamentoCodigo: '12', codigo: '1214', nombre: 'San Gerardo' },
  { departamentoCodigo: '12', codigo: '1215', nombre: 'San Jorge' },
  { departamentoCodigo: '12', codigo: '1216', nombre: 'San Luis de la Reina' },
  { departamentoCodigo: '12', codigo: '1217', nombre: 'San Miguel' },
  { departamentoCodigo: '12', codigo: '1218', nombre: 'San Rafael Oriente' },
  { departamentoCodigo: '12', codigo: '1219', nombre: 'Sesori' },
  { departamentoCodigo: '12', codigo: '1220', nombre: 'Uluazapa' },
  { departamentoCodigo: '13', codigo: '1301', nombre: 'Arambala' },
  { departamentoCodigo: '13', codigo: '1302', nombre: 'Cacaopera' },
  { departamentoCodigo: '13', codigo: '1303', nombre: 'Corinto' },
  { departamentoCodigo: '13', codigo: '1304', nombre: 'Chilanga' },
  { departamentoCodigo: '13', codigo: '1305', nombre: 'Delicias de Concepción' },
  { departamentoCodigo: '13', codigo: '1306', nombre: 'El Divisadero' },
  { departamentoCodigo: '13', codigo: '1307', nombre: 'El Rosario' },
  { departamentoCodigo: '13', codigo: '1308', nombre: 'Gualococti' },
  { departamentoCodigo: '13', codigo: '1309', nombre: 'Guatajiagua' },
  { departamentoCodigo: '13', codigo: '1310', nombre: 'Joateca' },
  { departamentoCodigo: '13', codigo: '1311', nombre: 'Jocoaitique' },
  { departamentoCodigo: '13', codigo: '1312', nombre: 'Jocoro' },
  { departamentoCodigo: '13', codigo: '1313', nombre: 'Lolotiquillo' },
  { departamentoCodigo: '13', codigo: '1314', nombre: 'Meanguera' },
  { departamentoCodigo: '13', codigo: '1315', nombre: 'Osicala' },
  { departamentoCodigo: '13', codigo: '1316', nombre: 'Perquín' },
  { departamentoCodigo: '13', codigo: '1317', nombre: 'San Carlos' },
  { departamentoCodigo: '13', codigo: '1318', nombre: 'San Fernando' },
  { departamentoCodigo: '13', codigo: '1319', nombre: 'San Francisco Gotera' },
  { departamentoCodigo: '13', codigo: '1320', nombre: 'San Isidro' },
  { departamentoCodigo: '13', codigo: '1321', nombre: 'San Simón' },
  { departamentoCodigo: '13', codigo: '1322', nombre: 'Sensembra' },
  { departamentoCodigo: '13', codigo: '1323', nombre: 'Sociedad' },
  { departamentoCodigo: '13', codigo: '1324', nombre: 'Torola' },
  { departamentoCodigo: '13', codigo: '1325', nombre: 'Yamabal' },
  { departamentoCodigo: '13', codigo: '1326', nombre: 'Yoloaiquín' },
  { departamentoCodigo: '14', codigo: '1401', nombre: 'Anamorós' },
  { departamentoCodigo: '14', codigo: '1402', nombre: 'Bolívar' },
  { departamentoCodigo: '14', codigo: '1403', nombre: 'Concepción de Oriente' },
  { departamentoCodigo: '14', codigo: '1404', nombre: 'Conchagua' },
  { departamentoCodigo: '14', codigo: '1405', nombre: 'El Carmen' },
  { departamentoCodigo: '14', codigo: '1406', nombre: 'El Sauce' },
  { departamentoCodigo: '14', codigo: '1407', nombre: 'Intipucá' },
  { departamentoCodigo: '14', codigo: '1408', nombre: 'La Unión' },
  { departamentoCodigo: '14', codigo: '1409', nombre: 'Lislique' },
  { departamentoCodigo: '14', codigo: '1410', nombre: 'Meanguera del Golfo' },
  { departamentoCodigo: '14', codigo: '1411', nombre: 'Nueva Esparta' },
  { departamentoCodigo: '14', codigo: '1412', nombre: 'Pasaquina' },
  { departamentoCodigo: '14', codigo: '1413', nombre: 'Polorós' },
  { departamentoCodigo: '14', codigo: '1414', nombre: 'San Alejo' },
  { departamentoCodigo: '14', codigo: '1415', nombre: 'San José' },
  { departamentoCodigo: '14', codigo: '1416', nombre: 'Santa Rosa de Lima' },
  { departamentoCodigo: '14', codigo: '1417', nombre: 'Yayantique' },
  { departamentoCodigo: '14', codigo: '1418', nombre: 'Yucuaiquín' },
];

export const monedas: readonly MonedaSeed[] = [
  { codigo: 'USD', nombre: 'Dólar estadounidense', simbolo: '$', decimales: 2 },
];

/**
 * Bancos de El Salvador. Catálogo editable: el `codigo` queda nulo para que
 * administración lo complete si su conciliación lo requiere.
 */
export const bancos: readonly BancoSeed[] = [
  { nombre: 'Banco Agrícola', codigo: null },
  { nombre: 'Banco Cuscatlán', codigo: null },
  { nombre: 'Banco Davivienda', codigo: null },
  { nombre: 'Banco Promérica', codigo: null },
  { nombre: 'Banco Hipotecario', codigo: null },
  { nombre: 'BAC Credomatic', codigo: null },
  { nombre: 'Banco de Fomento Agropecuario', codigo: null },
  { nombre: 'Banco Azteca', codigo: null },
  { nombre: 'Banco Central de Reserva de El Salvador', codigo: null },
];

export const zonas: readonly ZonaSeed[] = [
  { nombre: 'Zona Occidental', descripcion: 'Ahuachapán, Santa Ana y Sonsonate' },
  { nombre: 'Zona Central', descripcion: 'La Libertad y San Salvador' },
  { nombre: 'Zona Paracentral', descripcion: 'Chalatenango, Cuscatlán, La Paz, Cabañas y San Vicente' },
  { nombre: 'Zona Oriental', descripcion: 'Usulután, San Miguel, Morazán y La Unión' },
];

export const listasPrecio: readonly ListaPrecioSeed[] = [
  { nombre: 'Lista General', monedaCodigo: 'USD', esDefault: true },
  { nombre: 'Lista Mayorista', monedaCodigo: 'USD', esDefault: false },
];

/**
 * Categorías iniciales. `descuento_max_pct` se siembra en 0: la política
 * comercial concreta la define el negocio, no este seed.
 */
export const categoriasCliente: readonly CategoriaClienteSeed[] = [
  { nombre: 'General', listaPrecioNombre: 'Lista General' },
  { nombre: 'Mayorista', listaPrecioNombre: 'Lista Mayorista' },
  { nombre: 'Distribuidor', listaPrecioNombre: 'Lista Mayorista' },
];

export const categoriasProveedor: readonly CategoriaProveedorSeed[] = [
  { nombre: 'Materia prima' },
  { nombre: 'Insumos' },
  { nombre: 'Servicios' },
  { nombre: 'Activos fijos' },
];

/**
 * IVA de El Salvador (13%). `vigente_desde` se registra a la fecha de puesta
 * en marcha del sistema; si auditoría exige el historial previo de tasas, se
 * carga como otro registro en vez de reescribir este.
 */
export const impuestos: readonly ImpuestoSeed[] = [
  {
    codigo: 'IVA-13',
    nombre: 'IVA 13%',
    tipo: 'iva',
    tasa: '0.13000',
    incluidoEnPrecio: false,
    vigenteDesde: '2026-01-01',
    vigenteHasta: null,
  },
];

export interface ParametroSistemaSeed {
  clave: string;
  valor: string;
  descripcion: string;
}

/** Parámetros de sistema (T10). La tolerancia de matching es porcentaje. */
export const parametrosSistema: readonly ParametroSistemaSeed[] = [
  {
    clave: 'tolerancia_matching_pct',
    valor: '2',
    descripcion: 'Tolerancia máxima (%) entre OC, recepción y factura para aprobar 3-way matching',
  },
  {
    clave: 'dias_mora_suspension_credito',
    valor: '30',
    descripcion: 'Días de mora para evaluar suspensión automática de crédito (RN-CLI-03)',
  },
];
