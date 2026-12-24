import React, { useState, useEffect } from 'react';

const Lokacion = () => {
  const [locations, setLocations] = useState([]); 
  const [selectedLocation, setSelectedLocation] = useState(''); 
  const [botuesis, setBotuesis] = useState([]); 
  const [revistas, setRevistas] = useState([]); 
  const [filteredRevistas, setFilteredRevistas] = useState([]); 

  useEffect(() => {
    fetchBotuesis();

    fetchRevistas();
  }, []);

  const fetchBotuesis = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/botuesis');
      const data = await response.json();
      setBotuesis(data);
      
      const uniqueLocations = [...new Set(data.map((botuesi) => botuesi.Location))]; 
      setLocations(uniqueLocations);
    } catch (error) {
      console.error('Error fetching botuesis:', error);
    }
  };

  const fetchRevistas = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/revistas');
      const data = await response.json();
      setRevistas(data);
    } catch (error) {
      console.error('Error fetching revistas:', error);
    }
  };

  const handleLocationChange = (e) => {
    const selected = e.target.value;
    setSelectedLocation(selected);

    if (selected !== '') {
      const filtered = revistas.filter((revista) => {
        const botuesi = botuesis.find((b) => b.id === revista.BotuesisId);
        return botuesi && botuesi.Location === selected;
      });
      setFilteredRevistas(filtered);
    } else {
        setFilteredRevistas([]); 
    }
  };

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold">Filter Revistat by Botuesi Location</h1>

      {/* Location Dropdown */}
      <div className="mt-4">
        <label htmlFor="location" className="block text-sm font-medium mb-1">Select Location</label>
        <select
          id="location"
          value={selectedLocation}
          onChange={handleLocationChange}
          className="border p-2 rounded w-full"
        >
          {locations.map((location, index) => (
            <option key={index} value={location}>
              {location}
            </option>
          ))}
        </select>
      </div>

      {/* Revistas List */}
      <div className="mt-6">
        <h2 className="text-xl font-semibold">Revistat</h2>
        <ul className="mt-4 space-y-2">
          {filteredRevistas.length > 0 ? (
            filteredRevistas.map((revista) => (
              <li key={revista.id} className="p-2 border rounded">
                <span>
                  Name: {revista.MagazineName} - Issue Number: {revista.IssueNumber} - Botuesi ID: {revista.BotuesisId}
                </span>
              </li>
            ))
          ) : (
            <li>No revistas found for the selected location.</li>
          )}
        </ul>
      </div>
    </div>
  );
};

export default Lokacion;
